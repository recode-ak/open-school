import { describe, expect, it } from 'bun:test';
import {
  StreamAr,
  type StreamPolisIds,
  type StreamPolisNow,
  StudentAr,
} from '@o-scl/domain/stream';
import type { StreamState, StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import { AccruedStream } from './accrued-stream';

type StudentStay = NonNullable<StudentState['stays']>[number];

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 5, 1, 10);
const [MENTOR, OTHER_MENTOR, USER, OTHER_USER, STUDENT, STREAM] = [
  'ментор',
  'второй ментор',
  'человек',
  'другой человек',
  'запись',
  'поток',
].map((it) => testUuid(it)) as [string, string, string, string, string, string];

const stored = (
  status: StreamState['status'],
  extra: Partial<StreamState>,
): StreamState => ({
  uuid: STREAM,
  schoolId: testUuid('школа'),
  title: 'Поток - 7',
  description: 'Накопленное',
  mentorId: MENTOR,
  moduleId: testUuid('модуль'),
  startDate: T0,
  status,
  contentSnapshot: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});
const studentStored = (
  status: StudentState['status'],
  extra: Partial<StudentState>,
): StudentState => ({
  uuid: STUDENT,
  streamId: STREAM,
  userId: USER,
  enrolledAt: T0,
  status,
  currentStepId: testUuid('шаг'),
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

const PARENT = '10000000-0000-4000-8000-000000000001';
const POLIS = '10000000-0000-4000-8000-000000000002';
const PROJECT = '10000000-0000-4000-8000-000000000003';
const NAME = 'u7-school/Алгоритмика: ядро - 7';
const past = (day: string) => ({ day, imported: true as const });
const DAY_0 = { day: '2026-06-01' };
const DAY_1 = { day: '2026-06-02' };
const DAY_2 = { day: '2026-06-03' };

const ids: StreamPolisIds = {
  parentId: PARENT,
  polisId: POLIS,
  projectId: PROJECT,
  periodId: (studentId, { from, came }) =>
    came === 'unknown' ? studentId : `${studentId}:${from}`,
};
const P0 = `${STUDENT}:${T0}`;

const self: StudentStay = { from: T0, came: 'self' };
const student = (
  status: StudentState['status'],
  stays?: StudentStay[],
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(
    studentStored(status, { ...(stays && { stays }), ...extra }),
  );

const AUTHORS = {
  enrollment: {},
  active: { launchedAt: T0 + DAY, launchedBy: MENTOR },
  completed: {
    launchedAt: T0 + DAY,
    launchedBy: MENTOR,
    completedAt: T0 + 2 * DAY,
    completedBy: MENTOR,
  },
  archived: {},
} as const;

const diff = (
  status: StreamState['status'],
  students: StudentAr[] = [],
  now?: StreamPolisNow,
  extra: Partial<StreamState> = {},
) => {
  const state = stored(status, { number: 7, ...AUTHORS[status], ...extra });
  return new AccruedStream(
    { stream: StreamAr.restore(state), students, ids, name: NAME },
    now,
  ).diff();
};
const names = (it: ReturnType<typeof diff>) => it.steps.map((s) => s.name);

type Participant = StreamPolisNow['participants'][number];
const period = (
  periodId: string,
  gone?: string,
): Participant['periods'][number] => ({
  periodId,
  came: { at: T0, how: 'joined' },
  ...(gone && { gone: { at: T0, how: gone } }),
});
const participant = (
  periods: Participant['periods'],
  outcome?: string,
  personId = USER,
): Participant => ({
  person: { personId },
  periods,
  ...(outcome && { outcome: { text: outcome, at: T0 } }),
});
const now = (extra: Partial<StreamPolisNow> = {}, open = true) => ({
  polis: {
    enrollmentOpen: open,
    members: [{ person: { personId: MENTOR }, organizerSince: T0 }],
  },
  participants: [],
  project: { state: 'open' as const },
  ...extra,
});
const closed = {
  polis: { ...now({}, false).polis, closed: { at: T0 } as never },
};

describe('AccruedStream: заведение', () => {
  it('новый поток: полис, проект и набор — от ментора', () => {
    expect(diff('enrollment')).toEqual({
      gaps: [],
      steps: [
        {
          name: 'foundPolis',
          by: MENTOR,
          input: {
            polisId: POLIS,
            parentId: PARENT,
            kind: 'project',
            name: NAME,
            leaderId: MENTOR,
            basis: 'Поток открыт в школе',
            ownerApp: 'open-school',
            happened: past('2026-06-01'),
          },
        },
        {
          name: 'createProject',
          by: MENTOR,
          input: {
            projectId: PROJECT,
            polisId: PARENT,
            ownPolisId: POLIS,
            name: NAME,
            result: 'Поток завершён, исходы поставлены',
            happened: past('2026-06-01'),
          },
        },
        { name: 'openEnrollment', by: MENTOR, input: { polisId: POLIS } },
      ],
    });
  });

  it('результат потока — результат проекта, до 4000 знаков', () => {
    const result = (text: string) =>
      diff('enrollment', [], undefined, { result: text }).steps.flatMap((s) =>
        s.name === 'createProject' ? [s.input.result] : [],
      )[0];
    expect(result('  Пишет циклы ')).toBe('Пишет циклы');
    expect(result(' ')).toBe('Поток завершён, исходы поставлены');
    expect(result('я'.repeat(5000))).toHaveLength(4000);
    expect(result('Умеет:\r\n\t- циклы\u2028- \u202eфункции')).toBe(
      'Умеет:\n - циклы - функции',
    );
  });

  it('в наборе есть человек с прежним периодом — поток прошлый, заводит команда переноса', () => {
    expect(diff('enrollment', [student('active')])).toEqual({
      steps: [],
      gaps: [{ kind: 'past_stream' }],
    });
  });

  it('заведение оборвалось — досылается недостающее', () => {
    const { project, ...halfway } = now({}, false);
    expect(names(diff('enrollment', [], halfway))).toEqual([
      'createProject',
      'openEnrollment',
    ]);
  });

  it('запущен или завершён до того, как школа помнит авторов, — только отчёт', () => {
    for (const [status, extra] of [
      ['active', { launchedBy: undefined }],
      ['completed', { completedBy: undefined }],
    ] as const) {
      expect(diff(status, [], undefined, extra)).toEqual({
        steps: [],
        gaps: [{ kind: 'past_stream' }],
      });
    }
  });

  it.each([
    ['запустил', 'active', { launchedBy: undefined }, now()],
    ['завершил', 'completed', { completedBy: undefined }, now({}, false)],
  ] as const)(
    'поток в polis есть, кто %s — школа не помнит: только отчёт',
    (_, status, extra, known) => {
      expect(diff(status, [], known, extra)).toEqual({
        steps: [],
        gaps: [{ kind: 'past_stream' }],
      });
    },
  );
});

describe('AccruedStream: участие', () => {
  it('весь путь разом: приходы и уходы по порядку между открытием и закрытием набора', () => {
    const back: StudentStay = { from: T0 + 2 * DAY, came: 'accepted' };
    const it = diff('active', [
      student('active', [
        { ...self, gone: { at: T0 + DAY, by: 'platform', idleDays: 31 } },
        back,
      ]),
      student('active', [{ from: T0 + 1, came: 'self' }], {
        uuid: OTHER_USER,
        userId: OTHER_USER,
      }),
    ]);
    expect(it.gaps).toEqual([]);
    expect(it.steps.slice(2)).toEqual([
      { name: 'openEnrollment', by: MENTOR, input: { polisId: POLIS } },
      {
        name: 'joinPolis',
        by: USER,
        input: { polisId: POLIS, periodId: P0, happened: DAY_0 },
      },
      {
        name: 'joinPolis',
        by: OTHER_USER,
        input: {
          polisId: POLIS,
          periodId: `${OTHER_USER}:${T0 + 1}`,
          happened: DAY_0,
        },
      },
      {
        name: 'endParticipation',
        input: {
          polisId: POLIS,
          personId: USER,
          periodId: P0,
          basis: '31 день без занятий',
          happened: DAY_1,
        },
      },
      {
        name: 'addParticipant',
        by: MENTOR,
        input: {
          polisId: POLIS,
          personId: USER,
          periodId: `${STUDENT}:${back.from}`,
          happened: DAY_2,
        },
      },
      { name: 'closeEnrollment', by: MENTOR, input: { polisId: POLIS } },
    ]);
  });

  it('ушёл сам — от его имени', () => {
    const left = student('abandoned', [
      { ...self, gone: { at: T0 + DAY, by: 'self' } },
    ]);
    const polis = now({ participants: [participant([period(P0)])] });
    expect(diff('enrollment', [left], polis).steps).toEqual([
      {
        name: 'leaveParticipation',
        by: USER,
        input: {
          polisId: POLIS,
          periodId: P0,
          basis: 'Ушёл сам',
          happened: DAY_1,
        },
      },
    ]);
  });

  it('записался в набор, а в polis он уже закрыт, — добавляет приложение с причиной', () => {
    const late = diff('active', [student('active', [self])], now({}, false));
    expect(late.steps).toEqual([
      {
        name: 'addParticipant',
        input: {
          polisId: POLIS,
          personId: USER,
          periodId: P0,
          basis: 'Записался сам, пока шёл набор',
          happened: DAY_0,
        },
      },
    ]);
  });

  it('прежний период: не открывается, но открытый в polis закрывается', () => {
    const past = student('active');
    expect(diff('enrollment', [past], now())).toEqual({
      steps: [],
      gaps: [{ kind: 'past_period', userId: USER }],
    });
    const left = student('abandoned', [
      { from: T0, came: 'unknown', gone: { at: T0 + DAY, by: 'self' } },
    ]);
    const polis = now({ participants: [participant([period(STUDENT)])] });
    expect(names(diff('enrollment', [left], polis))).toEqual([
      'leaveParticipation',
    ]);
  });

  it('после отката периоды есть только в polis — новых не заводим', () => {
    const polis = now({ participants: [participant([period(P0)])] });
    expect(diff('enrollment', [student('active')], polis)).toEqual({
      steps: [],
      gaps: [{ kind: 'foreign_period', userId: USER }],
    });
  });

  it('решения, принятые в самом polis, не отменяются', () => {
    const record = student('active', [self]);
    const gaps = (it: StreamPolisNow) => {
      const res = diff('enrollment', [record], it);
      expect(res.steps).toEqual([]);
      return res.gaps;
    };
    expect(
      gaps(now({ participants: [participant([period(P0, 'ended')])] })),
    ).toEqual([{ kind: 'gone_in_polis', userId: USER }]);
    expect(
      gaps(now({ participants: [participant([period(P0, 'accepted')])] })),
    ).toEqual([{ kind: 'became_member', userId: USER }]);
    const member = { person: { personId: USER } };
    const { polis } = now();
    expect(
      gaps(now({ polis: { ...polis, members: [...polis.members, member] } })),
    ).toEqual([{ kind: 'became_member', userId: USER }]);
    expect(
      gaps(
        now({
          participants: [
            participant([period(P0)]),
            participant([period('чужой')], undefined, OTHER_USER),
          ],
        }),
      ),
    ).toEqual([{ kind: 'foreign_participant', userId: OTHER_USER }]);
  });

  it('прежний период не внесён — следующие ждут: после них его не внести', () => {
    const again = student('active', [
      { from: T0, came: 'unknown', gone: { at: T0 + DAY, by: 'self' } },
      { from: T0 + 2 * DAY, came: 'self' },
    ]);
    expect(diff('enrollment', [again], now())).toEqual({
      steps: [],
      gaps: [{ kind: 'past_period', userId: USER }],
    });
  });

  it('в polis участие закончили позже, чем человек вернулся в школе, — отчёт, остальные идут', () => {
    const back = student('active', [
      { ...self, gone: { at: T0 + DAY, by: 'self' } },
      { from: T0 + 2 * DAY, came: 'accepted' },
    ]);
    const other = student('active', [{ from: T0, came: 'self' }], {
      uuid: OTHER_USER,
      userId: OTHER_USER,
    });
    const ended = (at: number) => ({
      ...period(P0),
      gone: { at, how: 'ended' },
    });
    const at = (gone: number) =>
      diff(
        'enrollment',
        [back, other],
        now({ participants: [participant([ended(gone)])] }),
      );
    expect(at(T0 + 5 * DAY).gaps).toEqual([
      { kind: 'gone_in_polis', userId: USER },
    ]);
    expect(names(at(T0 + 5 * DAY))).toEqual(['joinPolis']);
    expect(names(at(T0 + 2 * DAY))).toEqual(['joinPolis', 'addParticipant']);
  });

  it('в polis идёт чужой период — свой рядом не заводим', () => {
    const polis = now({ participants: [participant([period('чужой')])] });
    expect(diff('enrollment', [student('active', [self])], polis)).toEqual({
      steps: [],
      gaps: [{ kind: 'foreign_period', userId: USER }],
    });
  });

  it('две записи человека: периоды по времени, исход — последней записи', () => {
    const first = student(
      'unfinished',
      [{ ...self, gone: { at: T0 + DAY, by: 'self' } }],
      { outcomeBy: MENTOR, completedAt: T0 + DAY },
    );
    const second = student('advanced', [{ from: T0 + 2 * DAY, came: 'self' }], {
      uuid: OTHER_USER,
      enrolledAt: T0 + 2 * DAY,
      completedAt: T0 + 3 * DAY,
      outcomeBy: MENTOR,
    });
    for (const records of [
      [first, second],
      [second, first],
    ]) {
      const { steps } = diff('active', records, now());
      expect(steps.map(({ name }) => name)).toEqual([
        'joinPolis',
        'leaveParticipation',
        'joinPolis',
        'closeEnrollment',
        'setOutcome',
      ]);
      expect(steps.at(-1)?.input).toMatchObject({ outcome: 'Пройден' });
    }
  });

  it('ментор уже не организатор полиса — прежде чем вернуть студента, входит', () => {
    const { polis } = now();
    const back = student('active', [{ from: T0, came: 'accepted' }]);
    const it = diff(
      'enrollment',
      [back],
      now({ polis: { ...polis, members: [] } }),
    );
    expect(names(it)).toEqual(['enterPolis', 'addParticipant']);
  });

  it('заявка и отказ в polis не идут', () => {
    const requests = [student('requested'), student('declined')];
    expect(diff('enrollment', requests, now())).toEqual({
      steps: [],
      gaps: [],
    });
  });
});

describe('AccruedStream: исход и завершение', () => {
  const passed = (outcomeBy: string | undefined = MENTOR) =>
    student('advanced', [self], { completedAt: T0 + DAY, outcomeBy });

  it('завершён: исход от поставившего, затем проект от завершившего', () => {
    const polis = now({ participants: [participant([period(P0)])] }, false);
    expect(diff('completed', [passed()], polis).steps).toEqual([
      {
        name: 'setOutcome',
        by: MENTOR,
        input: {
          polisId: POLIS,
          personId: USER,
          outcome: 'Пройден',
          happened: past('2026-06-02'),
        },
      },
      {
        name: 'completeProject',
        by: MENTOR,
        input: {
          projectId: PROJECT,
          words: 'Поток завершён, исходы поставлены',
          happened: past('2026-06-03'),
        },
      },
    ]);
  });

  it('действует не ментор — сначала входит в полис, один раз', () => {
    const polis = now({ participants: [participant([period(P0)])] });
    const it = diff('completed', [passed(OTHER_MENTOR)], polis, {
      launchedBy: OTHER_MENTOR,
      completedBy: OTHER_MENTOR,
    });
    expect(names(it)).toEqual([
      'enterPolis',
      'closeEnrollment',
      'setOutcome',
      'completeProject',
    ]);
    expect(new Set(it.steps.map(({ by }) => by))).toEqual(
      new Set([OTHER_MENTOR]),
    );
    expect(it.steps[0]).toEqual({
      name: 'enterPolis',
      by: OTHER_MENTOR,
      input: { polisId: POLIS, basis: 'Ведёт поток вместе с ментором' },
    });
  });

  it('исход тому, кого в polis нет, не ставится', () => {
    const member = { person: { personId: USER } };
    const { polis } = now({}, false);
    const it = diff(
      'active',
      [passed()],
      now({ polis: { ...polis, members: [...polis.members, member] } }),
    );
    expect(it).toEqual({
      steps: [],
      gaps: [{ kind: 'became_member', userId: USER }],
    });
  });

  it('другой исход в polis — возвращается школьный, и в закрытом полисе', () => {
    const polis = now({
      ...closed,
      participants: [participant([period(P0)], 'Не пройден')],
      project: { state: 'completed' },
    });
    expect(names(diff('completed', [passed()], polis))).toEqual(['setOutcome']);
  });

  it('исход без автора — отчёт; исхода в школе нет, а в polis есть — тоже', () => {
    const periods = [period(P0)];
    const past = student('advanced', [self]);
    expect(
      diff(
        'active',
        [past],
        now({ participants: [participant(periods)] }, false),
      ),
    ).toEqual({ steps: [], gaps: [{ kind: 'past_outcome', userId: USER }] });
    expect(
      diff(
        'active',
        [student('active', [self])],
        now({ participants: [participant(periods, 'Пройден')] }, false),
      ),
    ).toEqual({ steps: [], gaps: [{ kind: 'foreign_outcome', userId: USER }] });
  });

  it('дня исхода или завершения школа не помнит — не угадываем', () => {
    const polis = now({ participants: [participant([period(P0)])] }, false);
    const undated = student('advanced', [self], { outcomeBy: MENTOR });
    expect(diff('active', [undated], polis)).toEqual({
      steps: [],
      gaps: [{ kind: 'no_day', userId: USER }],
    });
    expect(
      diff('completed', [], now({}, false), { completedAt: undefined }),
    ).toEqual({ steps: [], gaps: [{ kind: 'no_day' }] });
  });

  it('закрытие оборвалось: полис закрыт, проект открыт — закрываем проект, участие не трогаем', () => {
    const polis = now(closed);
    expect(
      names(diff('completed', [student('active', [self])], polis)),
    ).toEqual(['completeProject']);
  });

  it('есть непереданное прошлое — проект не закрываем: потом его не внести', () => {
    expect(diff('completed', [student('active')], now({}, false))).toEqual({
      steps: [],
      gaps: [{ kind: 'past_period', userId: USER }],
    });
  });

  it('закрыт или остановлен в polis, а поток идёт — только отчёт', () => {
    for (const polis of [now(closed), now({ project: { state: 'stopped' } })]) {
      expect(diff('active', [student('active', [self])], polis)).toEqual({
        steps: [],
        gaps: [{ kind: 'closed_in_polis' }],
      });
    }
  });
});

it('всё дошло — шагов нет', () => {
  const polis = now({
    ...closed,
    participants: [participant([period(P0)], 'Пройден')],
    project: { state: 'completed' },
  });
  const done = student('advanced', [self], { outcomeBy: MENTOR });
  expect(diff('completed', [done], polis)).toEqual({ steps: [], gaps: [] });
});
