import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, OTHER_MENTOR, stored, T1 } from './stream/stream.fixture';
import type { StreamPolis } from './stream/stream-record.types';
import { StreamPolisActs } from './stream-polis-acts';
import { StudentAr } from './student/student.ar';
import {
  STUDENT,
  stored as studentStored,
  T0,
} from './student/student.fixture';

const ids = {
  parentId: '10000000-0000-4000-8000-000000000001',
  polisId: '10000000-0000-4000-8000-000000000002',
  projectId: '10000000-0000-4000-8000-000000000003',
};
const { parentId, polisId, projectId } = ids;
const NAME = 'u7-school/Алгоритмика: ядро - 7';

const acts = (organizers: string[] = [MENTOR]) =>
  new StreamPolisActs({
    ids,
    name: NAME,
    students: [
      StudentAr.restore(
        studentStored('advanced', {
          uuid: STUDENT,
          stays: [{ from: T0, came: 'self' }],
        }),
      ),
    ],
    organizers: new Set(organizers),
  });

const creating = (result?: string) => {
  const { status, createdAt, updatedAt, version, ...own } =
    stored('enrollment');
  const input = { ...own, number: 7, ...(result && { result }) };
  return expectOk(StreamAr.createBegun(input, T1));
};
const begun = (op: 'activate' | 'complete', by: string) => {
  const from = op === 'activate' ? 'enrollment' : 'active';
  const stream = StreamAr.restore(stored(from));
  expectOk(stream.begin(op, by, T1));
  return stream;
};
const enter = {
  name: 'enterPolis',
  by: OTHER_MENTOR,
  input: { polisId, basis: 'Ведёт поток вместе с ментором' },
} as const;

describe('StreamPolisActs: шаги начатого действия', () => {
  it('создать: полис, проект, набор — от имени ментора; решает полис', () => {
    // Организаторов ещё нет: ментор станет им вместе с полисом
    expect(acts([]).of(creating('Проект на GitHub'))).toEqual({
      steps: [
        {
          name: 'foundPolis',
          by: MENTOR,
          input: {
            polisId,
            parentId,
            kind: 'project',
            name: NAME,
            leaderId: MENTOR,
            basis: 'Поток открыт в школе',
            ownerApp: 'open-school',
          },
        },
        {
          name: 'createProject',
          by: MENTOR,
          input: {
            projectId,
            polisId: parentId,
            ownPolisId: polisId,
            name: NAME,
            result: 'Проект на GitHub',
          },
        },
        { name: 'openEnrollment', by: MENTOR, input: { polisId } },
      ],
      decisive: 'foundPolis',
    });
  });

  it('запустить: закрыть набор, это и решает', () => {
    expect(acts().of(begun('activate', MENTOR))).toEqual({
      steps: [{ name: 'closeEnrollment', by: MENTOR, input: { polisId } }],
      decisive: 'closeEnrollment',
    });
  });

  it('завершить: закрыть проект словами итога, это и решает', () => {
    const words = 'Поток завершён. Учились 1, прошли модуль 1';
    expect(acts().of(begun('complete', MENTOR))).toEqual({
      steps: [
        { name: 'completeProject', by: MENTOR, input: { projectId, words } },
      ],
      decisive: 'completeProject',
    });
  });

  it.each([
    ['activate', 'closeEnrollment'],
    ['complete', 'completeProject'],
  ] as const)('%s не организатором: сначала входит', (op, decisive) => {
    const act = acts().of(begun(op, OTHER_MENTOR));
    expect(act?.steps).toEqual([
      enter,
      expect.objectContaining({ name: decisive, by: OTHER_MENTOR }),
    ]);
    expect(act?.decisive).toBe(decisive);
  });

  it('ничего не начато — шагов нет', () => {
    expect(acts().of(StreamAr.restore(stored('active')))).toBeUndefined();
  });
});

describe('StreamPolisActs.isRecorded', () => {
  const enrolling: StreamPolis = {
    leader: { personId: MENTOR },
    enrollmentOpen: true,
  };
  const running: StreamPolis = { leader: { personId: MENTOR } };
  const closed: StreamPolis = {
    ...running,
    closed: { at: T1, basis: 'Проект завершён' },
  };

  it.each([
    ['создать', 'полиса нет', undefined, false],
    ['создать', 'полис есть', running, true],
    ['запустить', 'набор открыт', enrolling, false],
    ['запустить', 'набор закрыт', running, true],
    ['запустить', 'полиса нет', undefined, false],
    ['завершить', 'полис открыт', running, false],
    ['завершить', 'полис закрыт', closed, true],
    ['завершить', 'полиса нет', undefined, false],
    ['ничего не начато', 'полис закрыт', closed, false],
  ] as const)('%s, %s', (action, _, polis, isRecorded) => {
    const streams = {
      создать: creating(),
      запустить: begun('activate', MENTOR),
      завершить: begun('complete', MENTOR),
      'ничего не начато': StreamAr.restore(stored('active')),
    };
    expect(StreamPolisActs.isRecorded(streams[action], polis)).toBe(isRecorded);
  });
});
