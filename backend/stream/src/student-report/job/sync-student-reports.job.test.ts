import { beforeEach, describe, expect, it } from 'bun:test';
import { ReportErrors } from '@o-scl/domain/reports/contract';
import {
  StreamModuleDef,
  type StudentState,
  SyncStudentReportsJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  closedSession,
  contentSnapshot,
  done,
  issued,
  makeEnv,
  OTHER_STREAM,
  SCHOOL_POLIS,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  USER,
} from '../../student/uc/student-uc.fixture';
import { ReportsStub } from '../../study-day/reports-stub.fixture';
import { StudentReportId } from '../student-report-id';
import { SyncStudentReportsJob } from './sync-student-reports.job';

// Записи о днях студентов в целях учебных проектов: в какую цель, когда ждём,
// повтор, ответы polis, стирание. Слова считает `StudentReportText`.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 30 декабря 2026, 00:05 по школе (Asia/Oral, UTC+5). */
const NIGHT = Date.UTC(2026, 11, 29, 19, 5);
const MIDNIGHT = NIGHT - 5 * MINUTE;
const NOON = Date.UTC(2026, 11, 29, 7);
const YESTERDAY = '2026-12-29';
const POLIS = new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId;

const [intro] = contentSnapshot;
if (!intro) throw new Error('в снимке нет проекта');
const INTRO = intro.projectId;
const GAME = testUuid('game');
const GAME_STEP = testUuid('game-step');
const twoProjects = [
  intro,
  {
    projectId: GAME,
    projectTitle: 'Игра',
    lessons: [
      {
        lessonId: testUuid('game-lesson'),
        lessonTitle: 'Поле',
        stepIds: [GAME_STEP, testUuid('game-step-2')],
      },
    ],
  },
];
const [GOAL, GAME_GOAL] = [testUuid('goal'), testUuid('game-goal')];
const goal = (
  name: string,
  projects: { projectId: string; goalId: string; closed?: true }[],
  closed?: true,
) => ({ goalId: testUuid(name), projects, ...(closed && { closed }) });
const GOALS = [
  goal('top', [
    { projectId: INTRO, goalId: GOAL },
    { projectId: GAME, goalId: GAME_GOAL },
  ]),
];

const [OTHER, OTHER_USER] = [testUuid('other'), testUuid('other-user')];
const student = (
  extra: Partial<StudentState> = {},
  status: StudentState['status'] = 'active',
) =>
  studentState(status, {
    steps: [done(STEP_1, NOON - MINUTE, NOON)],
    goals: GOALS,
    ...extra,
  });
const other = (extra: Partial<StudentState> = {}) =>
  student({
    uuid: OTHER,
    userId: OTHER_USER,
    goals: [goal('top-2', [{ projectId: INTRO, goalId: testUuid('goal-2') }])],
    ...extra,
  });

/** Занятие на столько минут; шаг — у `student`. */
const studied = (minutes: number): Partial<StudentState> => ({
  studySessions: [closedSession(NOON - minutes * MINUTE, NOON, 'self')],
});

const idOf = (goalId = GOAL, studentId = STUDENT) =>
  StudentReportId.of(studentId, goalId, YESTERDAY);
const TEXT = '1 шаг урока «Урок 1», урок ещё не закончен.';

let env: ReturnType<typeof makeEnv>;
let reports: ReportsStub;
let job: SyncStudentReportsJob;

const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SyncStudentReportsJobDef)));
};
const statusOf = async (id = idOf()) =>
  (await env.studentReports.findById(id))?.reportStatus();
const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' });
/** Просьба стереть, как её оставила в файле v0.39.0. */
const askedToErase = async () => {
  const found = await env.studentReports.findById(idOf());
  if (!found) throw new Error('отметки нет');
  env.studentReports.seed({
    ...found.snapshot(),
    report: { status: 'erasing', askedBy: USER },
  });
};
/** Предупреждения самого задания: они называют запись. */
const warned = () =>
  env.ctx.logs.filter((it) => it.level === 'warn' && it.meta?.studentId);
const goalsWritten = () => reports.inputs.map((it) => it.goalId);

beforeEach(() => {
  env = makeEnv(NIGHT);
  reports = new ReportsStub();
  const deps = { ...env.deps, facades: new ModuleFacades([reports.facade]) };
  job = new SyncStudentReportsJob(deps, StreamModuleDef);
  env.seedStreams(streamOf('active', { contentSnapshot: twoProjects }));
  env.seedStudents(student());
});

describe('SyncStudentReportsJob — запись', () => {
  it('вчерашний день — запись о человеке в цель проекта; повтор молчит', async () => {
    const first = await runAt(NIGHT);
    const second = await runAt(NIGHT + 10 * MINUTE);

    expect(first).toMatchObject({ processed: 1, failed: 0 });
    expect(second).toMatchObject({ processed: 0, failed: 0 });
    expect(reports.calls).toStrictEqual(['recordAppReport']);
    expect(reports.inputs).toStrictEqual([
      {
        reportId: idOf(),
        polisId: POLIS,
        goalId: GOAL,
        personId: USER,
        day: YESTERDAY,
        text: TEXT,
      },
    ]);
    expect(await statusOf()).toBe('sent');
  });

  it('минуты студента — вместе со словами', async () => {
    env.seedStudents(student(studied(40)));

    await runAt(NIGHT);

    expect(reports.inputs).toMatchObject([{ text: TEXT, minutes: 40 }]);
  });

  it('шаг есть, а времени 0 — запись уходит без минут: ноль polis не примет', async () => {
    env.seedStudents(student(studied(0)));

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 0 });

    expect(reports.inputs).toMatchObject([{ text: TEXT }]);
    expect(reports.inputs[0]).not.toHaveProperty('minutes');
  });

  it('записанное без минут не трогаем: повторный прогон polis не зовёт', async () => {
    await runAt(NIGHT);
    env.seedStudents(student(studied(40)));

    expect((await runAt(NIGHT + 10 * MINUTE)).processed).toBe(0);

    expect(reports.calls).toStrictEqual(['recordAppReport']);
    expect(reports.inputs[0]).not.toHaveProperty('minutes');
  });

  it('шаги в двух проектах — по записи в каждую цель, без минут', async () => {
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(GAME_STEP, NOON, NOON + MINUTE),
    ];
    env.seedStudents(student({ steps, ...studied(40) }));

    await runAt(NIGHT);

    expect(goalsWritten()).toStrictEqual([GOAL, GAME_GOAL]);
    for (const input of reports.inputs) {
      expect(input).not.toHaveProperty('minutes');
    }
  });

  it('проект закончен вчера — запись в закрытую цель', async () => {
    const steps = [
      done(STEP_1, NOON - DAY, NOON - DAY),
      done(STEP_2, NOON - MINUTE, NOON),
    ];
    const goals = [
      goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }]),
    ];
    env.seedStudents(student({ steps, goals }));

    await runAt(NIGHT);

    expect(goalsWritten()).toStrictEqual([GOAL]);
    expect(reports.inputs[0]?.text).toBe(
      'Закончен последний урок «Урок 1», 1 шаг. Учебный проект сделан.',
    );
  });

  it.each(['abandoned', 'unfinished'] as const)(
    'в тот же день запись закрыта (%s) — сделанное до этого пишем',
    async (status) => {
      const goals = [
        goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
      ];
      env.seedStudents(student({ goals }, status));

      await runAt(NIGHT);

      expect(goalsWritten()).toStrictEqual([GOAL]);
    },
  );

  it.each([
    ['завершён', 'completed'],
    ['завершён и убран в архив', 'archived'],
  ] as const)('поток %s вчера — пишем; позавчера — нет', async (_, status) => {
    const ended = (completedAt: number) =>
      env.seedStreams(streamOf(status, { completedAt }));
    ended(MIDNIGHT - DAY - HOUR);
    await runAt(NIGHT);
    expect(reports.calls).toStrictEqual([]);

    ended(NOON + HOUR);
    await runAt(NIGHT);
    expect(goalsWritten()).toStrictEqual([GOAL]);
  });

  it('вернулся в тот же день, когда о нём уже записано, — второй записи нет', async () => {
    await runAt(NIGHT);
    env.seedStudents(
      student({
        goals: [
          goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
          goal('again', [{ projectId: INTRO, goalId: testUuid('goal-new') }]),
        ],
      }),
    );

    await runAt(NIGHT + 10 * MINUTE);

    expect(goalsWritten()).toStrictEqual([GOAL]);
  });

  it('цели проекта нет или шагов вчера нет — ни записи, ни отметки', async () => {
    env.seedStudents(
      student({ goals: [] }),
      other({ steps: [issued(STEP_1, NOON)] }),
    );

    expect(await runAt(NIGHT)).toMatchObject({ processed: 0, failed: 0 });
    expect(reports.calls).toStrictEqual([]);
    expect(await env.studentReports.findByDay(YESTERDAY)).toStrictEqual([]);
  });

  it('цели проекта нет — в журнале раз в день на запись, с id', async () => {
    env.seedStudents(student({ goals: [] }), other({ goals: [] }));

    await runAt(NIGHT);
    await runAt(NIGHT + 10 * MINUTE);

    expect(warned()).toMatchObject([
      { meta: { studentId: STUDENT, projectId: INTRO, day: YESTERDAY } },
      { meta: { studentId: OTHER, projectId: INTRO, day: YESTERDAY } },
    ]);

    const steps = [done(STEP_1, NOON + DAY - MINUTE, NOON + DAY)];
    env.seedStudents(student({ goals: [], steps }));
    await runAt(NIGHT + DAY);

    expect(warned()).toHaveLength(3);
  });
});

describe('SyncStudentReportsJob — ответы polis', () => {
  it('polis молчит — отметка «ждёт», следующий прогон доводит', async () => {
    reports.refuse('recordAppReport', silent());

    expect(await runAt(NIGHT)).toMatchObject({ failed: 1 });
    expect(await statusOf()).toBe('pending');

    reports.restore();
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('sent');
    expect(reports.reports.size).toBe(1);
  });

  it('ответ потерян, а день пересчитался — лежит первая запись, одна', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();
    reports.put(idOf(), {
      polisId: POLIS,
      goalId: GOAL,
      personId: USER,
      day: YESTERDAY,
      text: TEXT,
      erased: false,
    });
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(STEP_2, NOON, NOON + MINUTE),
    ];
    env.seedStudents(student({ steps }));

    expect(await runAt(NIGHT + 10 * MINUTE)).toMatchObject({ failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs.map((it) => it.text)).toStrictEqual([TEXT]);
  });

  it('начатое прежней версией, без минут, уже лежит — повтор с минутами его не меняет', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();
    reports.put(idOf(), {
      polisId: POLIS,
      goalId: GOAL,
      personId: USER,
      day: YESTERDAY,
      text: TEXT,
      erased: false,
    });
    env.seedStudents(student(studied(40)));

    expect(await runAt(NIGHT + 10 * MINUTE)).toMatchObject({ failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs[0]).not.toHaveProperty('minutes');
  });

  it('polis старше v0.23.0 минут не принял — ждёт и повторяет, после подъёма доходит', async () => {
    env.seedStudents(student(studied(40)));
    reports.refuse(
      'recordAppReport',
      CoreErrors.INPUT_VALIDATION.make({ issues: [] }),
    );

    expect(await runAt(NIGHT)).toMatchObject({ failed: 1 });
    expect(await statusOf()).toBe('pending');

    reports.restore();
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs).toMatchObject([{ minutes: 40 }]);
  });

  it('начатое повторяется в прежнюю цель, хотя завели новую', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();
    env.seedStudents(
      student({
        goals: [
          ...GOALS,
          goal('again', [{ projectId: INTRO, goalId: testUuid('goal-new') }]),
        ],
      }),
    );

    await runAt(NIGHT + 3 * DAY);

    expect(goalsWritten()).toStrictEqual([GOAL]);
  });

  it('старше 7 дней не повторяется, в журнале — одна строка', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();

    await runAt(NIGHT + 7 * DAY);
    await runAt(NIGHT + 7 * DAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(reports.calls).toStrictEqual(['recordAppReport']);
    expect(warned()).toHaveLength(1);
  });

  it('повторять стало нечего — пропуск без вызова', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();
    env.seedStudents(student({ steps: [] }));

    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(reports.reports.size).toBe(0);
    expect(warned()).toMatchObject([
      { meta: { studentId: STUDENT, goalId: GOAL, day: YESTERDAY } },
    ]);
  });

  it.each([
    ['стёрта у polis', ReportErrors.ERASED.make(), 'erased'],
    [
      'день поздний',
      ReportErrors.DAY_LATE.make({ latest: YESTERDAY }),
      'skipped',
    ],
  ] as const)('%s — больше не пишем', async (_name, refusal, status) => {
    reports.refuse('recordAppReport', refusal);

    await runAt(NIGHT);
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe(status);
    expect(reports.calls).toStrictEqual(['recordAppReport']);
  });
});

describe('SyncStudentReportsJob — один другого не задерживает', () => {
  it('отметка одного не пишется — другой записан', async () => {
    env.seedStudents(student(), other());
    env.studentReports.failOn(idOf());

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 1 });
    expect(reports.inputs.map((it) => it.personId)).toStrictEqual([OTHER_USER]);
  });

  it('студенты одного потока не читаются — другой поток записан', async () => {
    env.seedStreams(
      streamOf('active', { uuid: OTHER_STREAM }),
      streamOf('active', { contentSnapshot: twoProjects }),
    );
    const read = env.students.findByStream.bind(env.students);
    env.students.findByStream = async (streamId) => {
      if (streamId === OTHER_STREAM) throw new Error('не читается');
      return read(streamId);
    };

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 1 });
    expect(await statusOf()).toBe('sent');
  });

  it('конец урока ждёт polis — ждёт только этот студент, к концу дня пишем, что есть', async () => {
    const begun = {
      action: 'completeStep',
      at: MIDNIGHT - MINUTE,
      calledAt: MIDNIGHT - MINUTE,
      stepId: STEP_2,
    } as const;
    env.seedStudents(student({ begun }), other());

    await runAt(NIGHT);
    await runAt(MIDNIGHT + 23 * HOUR);
    expect(reports.inputs.map((it) => it.personId)).toStrictEqual([OTHER_USER]);

    await runAt(MIDNIGHT + 23 * HOUR + 50 * MINUTE);
    expect(await statusOf()).toBe('sent');
  });
});

describe('SyncStudentReportsJob — просьба стереть из файла v0.39.0', () => {
  it('исполняется и через месяц; следующий прогон не стирает и не пишет', async () => {
    await runAt(NIGHT);
    await askedToErase();

    await runAt(NIGHT + 30 * DAY);
    await runAt(NIGHT + 30 * DAY + 10 * MINUTE);

    expect(reports.reports.get(idOf())?.erased).toBe(true);
    expect(await statusOf()).toBe('erased');
    expect(reports.calls).toStrictEqual(['recordAppReport', 'eraseReport']);
  });

  it('polis молчит — ждёт следующего прогона; записи там нет — считаем стёртой', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    await askedToErase();
    reports.refuse('eraseReport', silent());
    await runAt(NIGHT + 10 * MINUTE);
    expect(await statusOf()).toBe('erasing');

    reports.restore();
    await runAt(NIGHT + 20 * MINUTE);
    await runAt(NIGHT + 30 * MINUTE);

    expect(await statusOf()).toBe('erased');
    expect(reports.reports.size).toBe(0);
  });
});
