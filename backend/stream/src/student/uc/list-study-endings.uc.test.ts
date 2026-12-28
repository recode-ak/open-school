import { beforeEach, describe, expect, it } from 'bun:test';
import {
  ListStudyEndingsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ListStudyEndingsUc } from './list-study-endings.uc';
import {
  makeEnv,
  owner,
  REQ,
  STREAM,
  STUDENT,
  studentState,
  system,
  T0,
  USER,
} from './student-uc.fixture';

// Чьё событие исхода или ухода сосед мог пропустить; отбор по моменту — у
// выборки `findEndedSince` (`STUDENT_QUERIES`).

let env: ReturnType<typeof makeEnv>;
const uc = () => new ListStudyEndingsUc(env.deps, StreamModuleDef);
const ask = async (since = T0) =>
  expectOk(await uc().handle({ since }, system, REQ));
const REF = { studentId: STUDENT, userId: USER, streamId: STREAM };
const left = {
  from: T0,
  came: 'self',
  gone: { at: T0 + 1, by: 'platform' },
} as const;

beforeEach(() => {
  env = makeEnv();
});

describe('ListStudyEndingsUc', () => {
  it('исход — вид, запись, человек, поток и исход, как у события completed', async () => {
    env.seedStudents(studentState('not_advanced', { completedAt: T0 + 1 }));

    expect(await ask()).toEqual([
      { kind: 'completed', ...REF, outcome: 'not_advanced' },
    ]);
  });

  it('уход — то же и кто закончил, как у события abandoned', async () => {
    env.seedStudents(
      studentState('abandoned', {
        stays: [left],
        abandonDetails: { who: 'platform', cause: 'inactivity' },
      }),
    );

    expect(await ask()).toEqual([
      { kind: 'abandoned', ...REF, who: 'platform' },
    ]);
  });

  it('кончил не позже момента — пусто', async () => {
    env.seedStudents(studentState('advanced', { completedAt: T0 + 1 }));

    expect(await ask(T0 + 1)).toEqual([]);
  });

  it('человеку закрыт: кто и когда ушёл, видно не каждому', async () => {
    expect(ListStudyEndingsUcDef.callers).toEqual(['system']);
    expectErr(await uc().handle({ since: T0 }, owner, REQ), 'UNAUTHORIZED');
  });
});
