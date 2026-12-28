import { describe, expect, it } from 'bun:test';
import {
  StreamAr,
  type StreamPolisIds,
  type StreamPolisNow,
  StudentAr,
} from '@o-scl/domain/stream';
import type { StreamState, StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import { PastStream } from './past-stream';
import type { PastSource } from './polis-past.types';

// Прошлое школы не помнит авторов, а дни — не всегда: тест держит, какой день
// уйдёт в polis, когда он «примерно» и что остановит запись — исправить нельзя.

const on = (day: string, hour = 10) =>
  Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
const day = (it: string) => ({ day: it, imported: true as const });
const about = (it: string) => ({ ...day(it), approximate: true as const });

const MENTOR = testUuid('ментор');
const MOVER = testUuid('переносчик');
const ANNA = testUuid('анна');
const BORIS = testUuid('борис');
const STEP = testUuid('шаг');
const RECORD = (userId: string) => testUuid(`запись ${userId}`);
const [PARENT, POLIS, PROJECT] = ['школа', 'полис', 'проект'].map((it) =>
  testUuid(it),
) as [string, string, string];
const STREAM = testUuid('поток');

const ids: StreamPolisIds = {
  parentId: PARENT,
  polisId: POLIS,
  projectId: PROJECT,
  periodId: (studentId) => `период ${studentId}`,
};

const stream = (extra: Partial<StreamState> = {}) =>
  StreamAr.restore({
    uuid: STREAM,
    schoolId: testUuid('школа u7'),
    title: 'Поток - 7',
    description: 'Прошлый',
    mentorId: MENTOR,
    moduleId: testUuid('модуль'),
    startDate: on('2026-06-05'),
    status: 'completed',
    contentSnapshot: [],
    createdAt: on('2026-06-01'),
    updatedAt: on('2026-07-01'),
    version: 0,
    ...extra,
  });

const student = (
  userId: string,
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore({
    uuid: RECORD(userId),
    streamId: STREAM,
    userId,
    enrolledAt: on('2026-06-02'),
    status,
    currentStepId: STEP,
    steps: [{ stepId: STEP, status: 'issued', issuedAt: on('2026-06-05') }],
    createdAt: on('2026-06-02'),
    updatedAt: on('2026-06-20'),
    version: 0,
    ...extra,
  });
const issued = (at: string) => ({
  steps: [{ stepId: STEP, status: 'issued' as const, issuedAt: on(at) }],
});
const passed = (extra: Partial<StudentState> = {}) =>
  student(ANNA, 'advanced', { completedAt: on('2026-06-30'), ...extra });

const plan = (
  students: StudentAr[] = [],
  extra: Partial<PastSource> = {},
  now?: StreamPolisNow,
) =>
  new PastStream(
    {
      stream: stream(),
      students,
      ids,
      name: 'u7-school/Ядро - 7',
      moverId: MOVER,
      leftAt: new Map(
        [ANNA, BORIS].map((it) => [RECORD(it), on('2026-06-20')]),
      ),
      at: on('2026-12-27'),
      ...extra,
    },
    now,
  ).plan();
const names = (it: ReturnType<typeof plan>) => it.steps.map((s) => s.name);

describe('PastStream: завершённый поток', () => {
  it('заводит и закрывает переносчик, людей и исходы пишет приложение, всё — перенесённое', () => {
    const { steps, problems } = plan([
      passed(),
      student(BORIS, 'abandoned', {
        abandonDetails: { who: 'mentor', cause: 'by_mentor' },
      }),
    ]);

    const about7 = { polisId: POLIS };
    expect(problems).toEqual([]);
    expect(steps).toEqual([
      {
        name: 'foundPolis',
        by: MOVER,
        input: {
          ...about7,
          parentId: PARENT,
          kind: 'project',
          name: 'u7-school/Ядро - 7',
          leaderId: MENTOR,
          organizerIds: [MOVER],
          basis: 'Перенос прошлого потока из школы',
          ownerApp: 'open-school',
          happened: day('2026-06-01'),
        },
      },
      {
        name: 'createProject',
        by: MOVER,
        input: {
          projectId: PROJECT,
          polisId: PARENT,
          ownPolisId: POLIS,
          name: 'u7-school/Ядро - 7',
          result: 'Поток завершён, исходы поставлены',
          happened: day('2026-06-01'),
        },
      },
      {
        name: 'addParticipant',
        input: {
          ...about7,
          personId: ANNA,
          periodId: `период ${RECORD(ANNA)}`,
          happened: day('2026-06-02'),
        },
      },
      {
        name: 'addParticipant',
        input: {
          ...about7,
          personId: BORIS,
          periodId: `период ${RECORD(BORIS)}`,
          happened: day('2026-06-02'),
        },
      },
      {
        name: 'endParticipation',
        input: {
          ...about7,
          personId: BORIS,
          periodId: `период ${RECORD(BORIS)}`,
          happened: about('2026-06-20'),
        },
      },
      {
        name: 'setOutcome',
        input: {
          ...about7,
          personId: ANNA,
          outcome: 'Пройден',
          happened: day('2026-06-30'),
        },
      },
      {
        name: 'completeProject',
        by: MOVER,
        input: {
          projectId: PROJECT,
          words: 'Поток завершён, исходы поставлены',
          happened: about('2026-07-01'),
        },
      },
    ]);
  });

  it('переносит сам ментор — вторым организатором себя не называет', () => {
    const [found] = plan([], { moverId: MENTOR }).steps;
    expect(found?.input).not.toHaveProperty('organizerIds');
  });

  it('день закрытия: помнит поток — он, нет — не раньше последнего исхода', () => {
    const late = passed({ completedAt: on('2026-07-09') });
    expect(plan([late]).closed).toEqual(about('2026-07-09'));

    const known = stream({ completedAt: on('2026-07-10') });
    expect(plan([late], { stream: known }).closed).toEqual(day('2026-07-10'));
  });

  it('заявки и отказы людьми потока не были', () => {
    const { people } = plan([
      student(ANNA, 'requested', { steps: [] }),
      student(BORIS, 'declined', { steps: [] }),
    ]);
    expect(people).toEqual([]);
  });
});

describe('PastStream: дни', () => {
  const came = (extra: Partial<StudentState>, others: StudentAr[] = []) =>
    plan([passed(extra), ...others]).people[0]?.came;

  it('записан до запуска — день записи, хоть шаг и выдан при запуске', () => {
    expect(came({})).toEqual(day('2026-06-02'));
  });

  it('первый шаг позже запуска — принят в идущий поток в этот день', () => {
    const others = [
      student(BORIS, 'advanced', { completedAt: on('2026-06-30') }),
    ];
    const accepted = { enrolledAt: on('2026-06-08'), ...issued('2026-06-10') };
    expect(came(accepted, others)).toEqual(about('2026-06-10'));
  });

  it('учился раньше, чем записан, — примерно с первого шага', () => {
    expect(came({ enrolledAt: on('2026-06-24') })).toEqual(about('2026-06-05'));
  });

  it('шагов нет — день записи', () => {
    expect(came({ steps: [] })).toEqual(day('2026-06-02'));
  });

  it('поток заведён не позже первого прихода', () => {
    const early = passed({ enrolledAt: on('2026-05-28') });
    const { founded, steps } = plan([early]);
    expect(founded).toEqual(about('2026-05-28'));
    expect(steps[0]?.input).toMatchObject({ happened: founded });
  });

  it('день — по UTC', () => {
    const edge = passed({ enrolledAt: on('2026-06-02', 23) });
    expect(plan([edge]).people[0]?.came).toEqual(day('2026-06-02'));
  });

  it('записался снова после ухода — прошлому периоду верен прежний приход', () => {
    const stays = [
      {
        from: on('2026-06-02'),
        came: 'unknown' as const,
        gone: { at: on('2026-06-20'), by: 'self' as const },
      },
      { from: on('2026-12-20'), came: 'accepted' as const },
    ];
    const back = student(ANNA, 'active', {
      enrolledAt: on('2026-12-20'),
      ...issued('2026-12-21'),
      stays: stays as never,
    });
    const it = plan([back], { stream: stream({ status: 'active' }) });
    expect(it.people[0]?.came).toEqual(day('2026-06-02'));
    expect(it.problems).toEqual([]);
  });

  it('шаги идут по дням, а не по порядку записей', () => {
    const late = passed({ enrolledAt: on('2026-06-04') });
    const { steps } = plan([late, student(BORIS, 'abandoned')]);
    const people = steps.flatMap(({ name, input }) =>
      name === 'addParticipant' ? [input.personId] : [],
    );
    expect(people).toEqual([BORIS, ANNA]);
  });

  it('день ухода из прежней копии главнее затёртого в записи', () => {
    const left = student(ANNA, 'abandoned', { updatedAt: on('2026-12-06') });
    const leftAt = new Map([[RECORD(ANNA), on('2026-06-12')]]);
    const { people, problems } = plan([left], { leftAt });
    expect(people[0]?.gone).toEqual(about('2026-06-12'));
    expect(problems).toEqual([]);
  });
});

describe('PastStream: чего писать нельзя', () => {
  it.each([
    [
      'уход позже закрытия',
      () =>
        plan([student(ANNA, 'abandoned')], {
          leftAt: new Map([[RECORD(ANNA), on('2026-07-02')]]),
        }),
    ],
    [
      'день ухода не подтверждён',
      () =>
        plan([student(ANNA, 'abandoned')], {
          stream: stream({ status: 'active' }),
          leftAt: new Map(),
        }),
    ],
    [
      'приход позже закрытия',
      () =>
        plan([
          student(ANNA, 'active', { enrolledAt: on('2026-07-05'), steps: [] }),
        ]),
    ],
    [
      'две записи',
      () => plan([passed(), passed({ uuid: testUuid('вторая') })]),
    ],
    ['ведёт поток', () => plan([student(MENTOR, 'active')])],
    ['переносит', () => plan([student(MOVER, 'active')])],
    [
      'день закрытия неизвестен',
      () => plan([passed()], { stream: stream({ status: 'archived' }) }),
    ],
    [
      'уход раньше прихода',
      () =>
        plan([student(ANNA, 'abandoned')], {
          leftAt: new Map([[RECORD(ANNA), on('2026-06-01')]]),
        }),
    ],
    [
      'исход раньше прихода',
      () => plan([passed({ completedAt: on('2026-06-01') })]),
    ],
    ['день ещё не наступил', () => plan([passed()], { at: on('2026-06-15') })],
    [
      'день ещё не наступил: 2026-07-01',
      () => plan([passed()], { at: on('2026-06-30') }),
    ],
    [
      'день ещё не наступил: 2026-06-30',
      () =>
        plan([passed()], {
          stream: stream({ status: 'active' }),
          at: on('2026-06-29'),
        }),
    ],
    ['дня исхода нет', () => plan([student(ANNA, 'advanced')])],
  ])('%s', (problem, make) => {
    expect(make().problems.join('; ')).toContain(problem);
  });

  it('всё в один день — можно', () => {
    const one = on('2026-06-05');
    const students = [
      passed({ enrolledAt: one, completedAt: one }),
      student(BORIS, 'abandoned', { enrolledAt: one }),
    ];
    const it = plan(students, {
      stream: stream({ completedAt: one }),
      leftAt: new Map([[RECORD(BORIS), one]]),
      at: one,
    });
    expect(it.problems).toEqual([]);
  });

  it('в polis поток закрыт, а в школе идёт', () => {
    const polis = {
      enrollmentOpen: false,
      members: [],
      closed: { at: 0 } as never,
    };
    const it = plan(
      [],
      { stream: stream({ status: 'active' }) },
      { polis, participants: [], project: { state: 'completed' } },
    );
    expect(it.problems).toEqual(['в polis поток закрыт, а в школе идёт']);
    expect(it.steps).toEqual([]);
  });
});

describe('PastStream: идущий поток', () => {
  const running = stream({ status: 'active' });

  it('заводит и вносит людей, но не закрывает; новое оставляет сверке', () => {
    const fresh = student(BORIS, 'active', {
      stays: [{ from: on('2026-12-26'), came: 'accepted' }],
    });
    const it = plan([student(ANNA, 'active'), fresh], { stream: running });
    expect(names(it)).toEqual([
      'foundPolis',
      'createProject',
      'addParticipant',
    ]);
    expect(it.people.map(({ userId }) => userId)).toEqual([ANNA]);
    expect(it.closed).toBeUndefined();
  });

  it('исход с автором и завершение с автором оставляет сверке', () => {
    const it = plan([passed({ outcomeBy: MENTOR })], {
      stream: stream({ completedBy: MENTOR, completedAt: on('2026-07-01') }),
    });
    expect(names(it)).toEqual([
      'foundPolis',
      'createProject',
      'addParticipant',
    ]);
  });
});

describe('PastStream: повтор', () => {
  const P = `период ${RECORD(BORIS)}`;
  const left = student(BORIS, 'abandoned');
  const now = (
    periods: StreamPolisNow['participants'][number]['periods'],
    extra: Partial<StreamPolisNow> = {},
  ): StreamPolisNow => ({
    polis: { enrollmentOpen: false, members: [] },
    participants: [{ person: { personId: BORIS }, periods }],
    project: { state: 'open' },
    ...extra,
  });
  const came = { at: on('2026-12-27'), how: 'added' as const };
  const gone = { at: 0, how: 'ended' as const };

  it.each([
    [
      'полис есть, проекта нет',
      { ...now([]), project: undefined },
      [
        'createProject',
        'addParticipant',
        'endParticipation',
        'completeProject',
      ],
    ],
    [
      'пришёл, но не ушёл',
      now([{ periodId: P, came }]),
      ['endParticipation', 'completeProject'],
    ],
    [
      'осталось закрыть',
      now([{ periodId: P, came, gone }]),
      ['completeProject'],
    ],
    [
      'внесено всё',
      now([{ periodId: P, came, gone }], { project: { state: 'completed' } }),
      [],
    ],
  ])('%s', (_, known, expected) => {
    const it = plan([left], {}, known as StreamPolisNow);
    expect(names(it)).toEqual(expected as never);
  });

  it('день ухода polis уже знает — подтверждать его больше нечем', () => {
    const happened = about('2026-06-12');
    const known = now([{ periodId: P, came, gone: { ...gone, happened } }]);
    const it = plan([left], { leftAt: new Map() }, known);
    expect(it.problems).toEqual([]);
    expect(it.people[0]?.gone).toEqual(happened);
  });

  it('ушёл уже после переноса — уход настоящий: дни прошлого его не касаются', () => {
    const at = on('2026-12-28');
    const period = { periodId: P, came };
    const gone = (it: number) => [
      { from: on('2026-06-02'), came: 'unknown', gone: { at: it, by: 'self' } },
    ];
    const it = (extra: Partial<StudentState>) =>
      plan(
        [student(BORIS, 'abandoned', { ...extra })],
        { leftAt: new Map(), stream: stream({ status: 'active' }) },
        now([period]),
      );
    const accrued = it({ stays: gone(at) as never });
    expect([accrued.steps, accrued.problems]).toEqual([[], []]);
    expect(accrued.people[0]?.gone).toBeUndefined();

    // Момент раньше переноса — это ещё прошлое: перенос оборвался.
    const past = it({ stays: gone(on('2026-12-20')) as never });
    expect(names(past)).toEqual(['endParticipation']);
    expect(past.problems.join()).toContain('день ухода не подтверждён');
  });

  it('чужой период в polis — помеха: второго не заводит', () => {
    const it = plan([left], {}, now([{ periodId: 'прежний', came }]));
    expect(names(it)).not.toContain('addParticipant');
    expect(it.problems.join()).toContain('в polis другой период');
  });

  it('исход уже тот же — шага нет', () => {
    const known = now([]);
    const participants = [
      {
        person: { personId: ANNA },
        periods: [{ periodId: `период ${RECORD(ANNA)}`, came }],
        outcome: { text: 'Пройден', at: 0 },
      },
    ];
    const it = plan([passed()], {}, { ...known, participants } as never);
    expect(names(it)).toEqual(['completeProject']);
  });
});
