import { beforeEach, describe, expect, it } from 'bun:test';
import { ReportErrors } from '@o-scl/domain/reports/contract';
import {
  StreamModuleDef,
  StudentReportAr,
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

// Записи о днях студентов — в цели учебного проекта и в цели студента: в какую
// цель, когда ждём, повтор, ответы polis, стирание. Слова считают
// `ProjectDayText` и `ProgramDayText`.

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
/** Цели студента: первая и заведённая, когда он вернулся. */
const [TOP, AGAIN] = [testUuid('top'), testUuid('again')];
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

const idOf = (goalId = GOAL) =>
  StudentReportId.projectDay(STUDENT, goalId, YESTERDAY);
const topIdOf = (goalId = TOP) =>
  StudentReportId.studentDay(STUDENT, goalId, YESTERDAY);
const TEXT = '1 шаг в уроке «Урок 1».';
const TOP_TEXT = `Проект 1 из 2 «${intro.projectTitle}»: 1 шаг.`;
/** Он вернулся: прежняя цель закрыта, заведена новая с тем же проектом. */
const RETURNED = [
  goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
  goal('again', [{ projectId: INTRO, goalId: testUuid('goal-new') }]),
];

let env: ReturnType<typeof makeEnv>;
let reports: ReportsStub;
let job: SyncStudentReportsJob;

const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SyncStudentReportsJobDef)));
};
const statusOf = async (id = idOf()) =>
  (await env.studentReports.findById(id))?.reportStatus();
/** Отметка о дне в цели проекта, как её оставила в файле v0.40.0. */
const begunEarlier = async (status: 'pending' | 'sent') => {
  const { kind: _, ...row } = expectOk(
    StudentReportAr.create(
      {
        uuid: idOf(),
        kind: 'projectDay',
        studentId: STUDENT,
        streamId: STREAM,
        projectId: INTRO,
        goalId: GOAL,
        day: YESTERDAY,
      },
      NIGHT,
    ),
  ).snapshot();
  env.studentReports.seed({ ...row, report: { status } });
};
const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' });
/** Отказ, которого школа не ждёт: чинить код, запись повторяется. */
const POLIS_BUG = CoreErrors.INPUT_VALIDATION.make({ issues: [] });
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
  it('вчерашний день — запись в цель проекта и запись в цель студента, минуты только в ней; повтор молчит', async () => {
    env.seedStudents(student(studied(40)));

    const first = await runAt(NIGHT);
    const second = await runAt(NIGHT + 10 * MINUTE);

    expect(first).toMatchObject({ processed: 2, failed: 0 });
    expect(second).toMatchObject({ processed: 0, failed: 0 });
    expect(reports.calls).toHaveLength(2);
    const about = { polisId: POLIS, personId: USER, day: YESTERDAY };
    expect(reports.inputs).toStrictEqual([
      { ...about, reportId: idOf(), goalId: GOAL, text: TEXT },
      {
        ...about,
        reportId: topIdOf(),
        goalId: TOP,
        text: TOP_TEXT,
        minutes: 40,
      },
    ]);
    expect(await statusOf()).toBe('sent');
    expect(await statusOf(topIdOf())).toBe('sent');
  });

  it('шаг есть, а времени 0 — обе записи без минут: ноль polis не примет', async () => {
    env.seedStudents(student(studied(0)));

    expect(await runAt(NIGHT)).toMatchObject({ processed: 2, failed: 0 });

    for (const input of reports.inputs) {
      expect(input).not.toHaveProperty('minutes');
    }
  });

  it('шаги в двух проектах — по записи в цель каждого и одна в цель студента, с минутами всего дня', async () => {
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(GAME_STEP, NOON, NOON + MINUTE),
    ];
    env.seedStudents(student({ steps, ...studied(40) }));

    await runAt(NIGHT);

    expect(
      reports.inputs.map(({ goalId, minutes }) => [goalId, minutes]),
    ).toStrictEqual([
      [GOAL, undefined],
      [GAME_GOAL, undefined],
      [TOP, 40],
    ]);
  });

  it('проект закончен вчера — запись и в закрытую цель', async () => {
    const steps = [
      done(STEP_1, NOON - DAY, NOON - DAY),
      done(STEP_2, NOON - MINUTE, NOON),
    ];
    const goals = [
      goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }]),
    ];
    env.seedStudents(student({ steps, goals }));

    await runAt(NIGHT);

    expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
    expect(reports.inputs.map((it) => it.text)).toStrictEqual([
      'Закончен последний урок «Урок 1», 1 шаг. Учебный проект закончен.',
      `Закончен проект 1 из 2 «${intro.projectTitle}»: 1 шаг.`,
    ]);
  });

  it.each(['abandoned', 'unfinished'] as const)(
    'в тот же день запись закрыта (%s) — сделанное до этого пишем',
    async (status) => {
      const goals = [
        goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
      ];
      env.seedStudents(student({ goals }, status));

      await runAt(NIGHT);

      expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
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
    expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
  });

  it('вернулся раньше — обе записи в новые цели', async () => {
    env.seedStudents(student({ goals: RETURNED }));

    await runAt(NIGHT);

    expect(goalsWritten()).toStrictEqual([testUuid('goal-new'), AGAIN]);
  });

  it('вернулся, когда о дне уже записано, — вторых записей нет', async () => {
    await runAt(NIGHT);
    env.seedStudents(student({ goals: RETURNED }));

    await runAt(NIGHT + 10 * MINUTE);

    expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
  });

  it('у второго проекта дня цели ещё нет — остальные записи не ждут', async () => {
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(GAME_STEP, NOON, NOON + MINUTE),
    ];
    const goals = [goal('top', [{ projectId: INTRO, goalId: GOAL }])];
    env.seedStudents(student({ steps, goals }));

    await runAt(NIGHT);

    expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
    expect(warned()).toMatchObject([{ meta: { projectId: GAME } }]);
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
  it('polis молчит — обе ждут, следующий прогон доводит', async () => {
    env.seedStudents(student(studied(40)));
    reports.refuse('recordAppReport', silent());

    expect(await runAt(NIGHT)).toMatchObject({ processed: 0, failed: 2 });
    expect(await statusOf()).toBe('pending');
    expect(await statusOf(topIdOf())).toBe('pending');

    reports.restore();
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('sent');
    expect(await statusOf(topIdOf())).toBe('sent');
    expect(
      reports.inputs.map(({ text, minutes }) => [text, minutes]),
    ).toStrictEqual([
      [TEXT, undefined],
      [TOP_TEXT, 40],
    ]);
  });

  it('ответ потерян, а день пересчитался — лежит первая запись, одна', async () => {
    reports.refuse('recordAppReport', silent(), TOP);
    await runAt(NIGHT);
    reports.restore();
    reports.put(topIdOf(), {
      polisId: POLIS,
      goalId: TOP,
      personId: USER,
      day: YESTERDAY,
      text: TOP_TEXT,
      erased: false,
    });
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(STEP_2, NOON, NOON + MINUTE),
    ];
    env.seedStudents(student({ steps }));

    expect(await runAt(NIGHT + 10 * MINUTE)).toMatchObject({ failed: 0 });

    expect(await statusOf(topIdOf())).toBe('sent');
    expect(reports.inputs.map((it) => it.text)).toStrictEqual([TEXT, TOP_TEXT]);
  });

  it('повтор через три дня — те же слова и минуты и прежние цели, хотя он ушёл дальше и вернулся', async () => {
    env.seedStudents(student(studied(40)));
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();
    const steps = [
      done(STEP_1, NOON - MINUTE, NOON),
      done(STEP_2, NIGHT, NIGHT + MINUTE),
      done(GAME_STEP, NIGHT + MINUTE, NIGHT + 2 * MINUTE),
    ];
    env.seedStudents(student({ steps, goals: RETURNED, ...studied(40) }));

    await runAt(NIGHT + 3 * DAY);

    expect(reports.inputs.filter((it) => it.day === YESTERDAY)).toMatchObject([
      { goalId: GOAL, personId: USER, text: TEXT },
      { goalId: TOP, personId: USER, text: TOP_TEXT, minutes: 40 },
    ]);
  });

  it('старше 7 дней не повторяется, в журнале — по строке на запись', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();

    await runAt(NIGHT + 7 * DAY);
    await runAt(NIGHT + 7 * DAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(await statusOf(topIdOf())).toBe('skipped');
    expect(reports.calls).toHaveLength(2);
    expect(warned()).toHaveLength(2);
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
      { meta: { studentId: STUDENT, goalId: TOP, day: YESTERDAY } },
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
    expect(await statusOf(topIdOf())).toBe(status);
    expect(reports.calls).toHaveLength(2);
  });
});

describe('SyncStudentReportsJob — одно другого не задерживает', () => {
  it.each([
    ['проекта: polis молчит', GOAL, silent(), idOf(), topIdOf()],
    ['проекта: отказ', GOAL, POLIS_BUG, idOf(), topIdOf()],
    ['студента: polis молчит', TOP, silent(), topIdOf(), idOf()],
    ['студента: отказ', TOP, POLIS_BUG, topIdOf(), idOf()],
  ] as const)(
    'запись в цель %s — другая лежит, а эту доводит повтор',
    async (_name, goalId, refusal, failed, written) => {
      reports.refuse('recordAppReport', refusal, goalId);

      expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 1 });
      expect(await statusOf(failed)).toBe('pending');
      expect(await statusOf(written)).toBe('sent');

      reports.restore();
      await runAt(NIGHT + 10 * MINUTE);
      expect(await statusOf(failed)).toBe('sent');
    },
  );

  it.each([
    ['проекта', idOf(), TOP],
    ['студента', topIdOf(), GOAL],
  ] as const)(
    'отметка о записи в цель %s не пишется — другая запись сделана',
    async (_name, failed, written) => {
      env.studentReports.failOn(failed);

      expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 1 });
      expect(goalsWritten()).toStrictEqual([written]);
    },
  );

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

    expect(await runAt(NIGHT)).toMatchObject({ processed: 2, failed: 1 });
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
    expect(new Set(reports.inputs.map((it) => it.personId))).toEqual(
      new Set([OTHER_USER]),
    );

    await runAt(MIDNIGHT + 23 * HOUR + 50 * MINUTE);
    expect(await statusOf()).toBe('sent');
    expect(await statusOf(topIdOf())).toBe('sent');
  });
});

describe('SyncStudentReportsJob — день, начатый v0.40.0', () => {
  /** Как записывала прежняя версия: свои слова и минуты в цели проекта. */
  const EARLIER = {
    polisId: POLIS,
    goalId: GOAL,
    personId: USER,
    day: YESTERDAY,
    text: '1 шаг урока «Урок 1», урок ещё не закончен.',
    minutes: 40,
    erased: false,
  };

  it('записан — записи в цель студента за него нет, со следующего дня она есть', async () => {
    const tomorrow = done(STEP_2, NIGHT, NIGHT + MINUTE);
    const [first] = student().steps;
    if (!first) throw new Error('шага нет');
    env.seedStudents(student({ steps: [first, tomorrow], ...studied(40) }));
    await begunEarlier('sent');

    expect(await runAt(NIGHT)).toMatchObject({ processed: 0, failed: 0 });
    expect(reports.calls).toStrictEqual([]);

    await runAt(NIGHT + DAY);
    expect(goalsWritten()).toStrictEqual([GOAL, TOP]);
  });

  it('ответ потерян, запись с минутами и прежними словами уже лежит — доводится, polis её не меняет', async () => {
    env.seedStudents(student(studied(40)));
    await begunEarlier('pending');
    reports.put(idOf(), EARLIER);

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs).toMatchObject([{ text: EARLIER.text, minutes: 40 }]);
  });

  it('до polis не дошла — уходит новыми словами, одна', async () => {
    env.seedStudents(student(studied(40)));
    await begunEarlier('pending');

    await runAt(NIGHT);

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs).toMatchObject([{ goalId: GOAL, text: TEXT }]);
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
    expect(reports.calls.filter((it) => it === 'eraseReport')).toHaveLength(1);
    expect(await statusOf(topIdOf())).toBe('sent');
  });

  it('polis молчит — ждёт следующего прогона; записи там нет — считаем стёртой', async () => {
    reports.refuse('recordAppReport', silent(), GOAL);
    await runAt(NIGHT);
    await askedToErase();
    reports.refuse('eraseReport', silent());
    await runAt(NIGHT + 10 * MINUTE);
    expect(await statusOf()).toBe('erasing');

    reports.restore();
    await runAt(NIGHT + 20 * MINUTE);
    await runAt(NIGHT + 30 * MINUTE);

    expect(await statusOf()).toBe('erased');
    expect(goalsWritten()).toStrictEqual([TOP]);
  });
});
