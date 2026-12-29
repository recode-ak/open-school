import { beforeEach, describe, expect, it } from 'bun:test';
import { ReportErrors } from '@o-scl/domain/reports/contract';
import {
  StreamModuleDef,
  StudentReportAr,
  type StudentState,
  SyncStudentReportsJobDef,
  SyncStudentWeeksJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  closedSession,
  contentSnapshot,
  done,
  makeEnv,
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
import { WeeksStub } from '../../study-day/weeks-stub.fixture';
import { StudentReportId } from '../student-report-id';
import { SyncStudentReportsJob } from './sync-student-reports.job';
import { SyncStudentWeeksJob } from './sync-student-weeks.job';

// Недели студентов в polis — в цели учебного проекта и в цели студента. Общее с
// днями (порядок, отказы, просрочка) держит `sync-student-reports.job.test.ts`;
// здесь — своё у недели. Неделя — 28.12–03.01.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Понедельник 4 января 2027, 0:00 по школе (Asia/Oral, UTC+5). */
const MONDAY = Date.UTC(2027, 0, 3, 19);
const TUESDAY_NOON = Date.UTC(2026, 11, 29, 7);
const FRIDAY_NOON = TUESDAY_NOON + 3 * DAY;
const [FROM, TO] = ['2026-12-28', '2027-01-03'];
const POLIS = new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId;

const [intro] = contentSnapshot;
if (!intro) throw new Error('в снимке нет проекта');
const INTRO = intro.projectId;
const [GAME, GAME_STEP] = [testUuid('game'), testUuid('game-step')];
const twoProjects = [
  intro,
  {
    projectId: GAME,
    projectTitle: 'Игра',
    lessons: [
      {
        lessonId: testUuid('game-lesson'),
        lessonTitle: 'Поле',
        stepIds: [GAME_STEP],
      },
    ],
  },
];
const [GOAL, GAME_GOAL] = [testUuid('goal'), testUuid('game-goal')];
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
/** Он ушёл и вернулся: прежняя цель закрыта, заведена новая. */
const RETURNED = [
  goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
  goal('again', [{ projectId: INTRO, goalId: testUuid('goal-new') }]),
];

const student = (
  extra: Partial<StudentState> = {},
  status: StudentState['status'] = 'active',
) =>
  studentState(status, {
    steps: [done(STEP_1, TUESDAY_NOON - MINUTE, TUESDAY_NOON)],
    goals: GOALS,
    ...extra,
  });
const lesson = [
  done(STEP_1, TUESDAY_NOON - MINUTE, TUESDAY_NOON),
  done(STEP_2, FRIDAY_NOON - MINUTE, FRIDAY_NOON),
];

const idOf = StudentReportId.projectWeek(STUDENT, GOAL, TO);
const topIdOf = StudentReportId.studentWeek(STUDENT, TOP, TO);
const TEXT = '1 шаг в уроке «Урок 1».';
const TOP_TEXT = 'Проект 1 из 2 «Введение»: 1 шаг.';

let env: ReturnType<typeof makeEnv>;
let weeks: WeeksStub;
let job: SyncStudentWeeksJob;

const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SyncStudentWeeksJobDef)));
};
const statusOf = async (id = idOf) =>
  (await env.studentReports.findById(id))?.reportStatus();
const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' });
const warned = () =>
  env.ctx.logs.filter((it) => it.level === 'warn' && it.meta?.studentId);
const said = () => weeks.sent.map(({ goalId, text }) => [goalId, text]);

beforeEach(() => {
  env = makeEnv(MONDAY);
  weeks = new WeeksStub();
  job = new SyncStudentWeeksJob(
    { ...env.deps, facades: new ModuleFacades([weeks.facade]) },
    StreamModuleDef,
  );
  env.seedStreams(streamOf('active', { contentSnapshot: twoProjects }));
  env.seedStudents(student());
});

describe('SyncStudentWeeksJob — запись', () => {
  it('понедельник 0:00 — в цель проекта и в цель студента, обе без минут; дальше тихо', async () => {
    const studySessions = [
      closedSession(TUESDAY_NOON - HOUR, TUESDAY_NOON, 'self'),
    ];
    env.seedStudents(student({ studySessions }));

    expect(await runAt(MONDAY)).toMatchObject({ processed: 2, failed: 0 });
    expect(await runAt(MONDAY + 5 * HOUR)).toMatchObject({ processed: 0 });

    const about = { polisId: POLIS, personId: USER, from: FROM, to: TO };
    expect(weeks.sent).toStrictEqual([
      { ...about, reportId: idOf, goalId: GOAL, text: TEXT },
      { ...about, reportId: topIdOf, goalId: TOP, text: TOP_TEXT },
    ]);
    expect(await statusOf()).toBe('sent');
    expect(await statusOf(topIdOf)).toBe('sent');
  });

  it('воскресенье 23:59 — рано: неделя не кончилась, а прошлой школа не дописывает', async () => {
    const at = TUESDAY_NOON - 7 * DAY;
    env.seedStudents(student({ steps: [done(STEP_1, at, at)] }));

    await runAt(MONDAY - MINUTE);

    expect(weeks.sent).toStrictEqual([]);
  });

  it('не занимался или шаги уже после полуночи — недели в его целях нет', async () => {
    env.seedStudents(student({ steps: [done(STEP_1, MONDAY, MONDAY)] }));

    expect(await runAt(MONDAY + HOUR)).toMatchObject({ processed: 0 });

    expect(weeks.sent).toStrictEqual([]);
    expect(warned()).toStrictEqual([]);
  });

  it('закончил проект и начал другой — запись в цель каждого и одна в цель студента', async () => {
    const steps = [...lesson, done(GAME_STEP, FRIDAY_NOON, FRIDAY_NOON + HOUR)];
    env.seedStudents(student({ steps }));

    await runAt(MONDAY);

    expect(said()).toStrictEqual([
      [GOAL, 'Учебный проект закончен. За неделю — урок «Урок 1», 2 шага.'],
      [GAME_GOAL, 'Учебный проект закончен. За неделю — урок «Поле», 1 шаг.'],
      [
        TOP,
        'Закончены проекты 1 «Введение» и 2 «Игра» из 2: 3 шага. Программа пройдена.',
      ],
    ]);
  });

  it('ушёл посреди недели — сделанное до ухода в закрытых целях', async () => {
    const closed = [
      goal('top', [{ projectId: INTRO, goalId: GOAL, closed: true }], true),
    ];
    env.seedStudents(student({ goals: closed }, 'abandoned'));

    await runAt(MONDAY);

    expect(said()).toStrictEqual([
      [GOAL, TEXT],
      [TOP, TOP_TEXT],
    ]);
  });

  it('вернулся на той же неделе — вся неделя в новых целях, по одной записи', async () => {
    env.seedStudents(student({ steps: lesson, goals: RETURNED }));

    await runAt(MONDAY);

    expect(weeks.sent).toMatchObject([
      {
        goalId: testUuid('goal-new'),
        text: 'Учебный проект закончен. За неделю — урок «Урок 1», 2 шага.',
      },
      { goalId: AGAIN },
    ]);
  });

  it('поток закрыт посреди недели — недели студентов пишем', async () => {
    env.seedStreams(
      streamOf('completed', {
        contentSnapshot: twoProjects,
        completedAt: FRIDAY_NOON,
      }),
    );

    await runAt(MONDAY);

    expect(weeks.accepted.map((it) => it.goalId)).toStrictEqual([GOAL, TOP]);
  });

  it('цели проекта нет — в журнале раз за неделю', async () => {
    env.seedStudents(student({ goals: [] }));

    await runAt(MONDAY);
    await runAt(MONDAY + DAY);

    expect(weeks.sent).toStrictEqual([]);
    expect(warned()).toMatchObject([
      { meta: { studentId: STUDENT, projectId: INTRO, day: TO } },
    ]);
  });

  it('конец урока ждёт polis — запись ждёт его, но не дольше понедельника', async () => {
    const begun = {
      action: 'completeStep',
      at: MONDAY - MINUTE,
      calledAt: MONDAY - MINUTE,
      stepId: STEP_2,
    } as const;
    env.seedStudents(student({ begun }));

    await runAt(MONDAY + 5 * HOUR);
    expect(weeks.sent).toStrictEqual([]);

    await runAt(MONDAY + 23 * HOUR + 50 * MINUTE);
    expect(weeks.accepted).toHaveLength(2);
  });
});

describe('SyncStudentWeeksJob — повтор и ответы polis', () => {
  it('повтор через три дня — те же слова и прежние цели, хотя он ушёл дальше и вернулся', async () => {
    weeks.refuse(silent());
    expect(await runAt(MONDAY)).toMatchObject({ processed: 0, failed: 2 });
    weeks.restore();
    const steps = [
      done(STEP_1, TUESDAY_NOON - MINUTE, TUESDAY_NOON),
      done(STEP_2, MONDAY, MONDAY + HOUR),
    ];
    env.seedStudents(student({ steps, goals: RETURNED }));

    await runAt(MONDAY + 3 * DAY);

    expect(weeks.sent.slice(2)).toStrictEqual(weeks.sent.slice(0, 2));
    expect(weeks.accepted).toHaveLength(2);
    expect(await statusOf()).toBe('sent');
    expect(await statusOf(topIdOf)).toBe('sent');
  });

  it('с понедельника через неделю не повторяется — по строке в журнале на запись', async () => {
    weeks.refuse(silent());
    await runAt(MONDAY);
    weeks.restore();

    await runAt(MONDAY + 7 * DAY);
    await runAt(MONDAY + 7 * DAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(await statusOf(topIdOf)).toBe('skipped');
    expect(weeks.accepted).toStrictEqual([]);
    expect(warned()).toHaveLength(2);
  });

  it.each([
    ['молчит', 'предупреждение', silent(), 'warn'],
    [
      'отказал',
      'ошибка: чинить код',
      CoreErrors.INPUT_VALIDATION.make({ issues: [] }),
      'error',
    ],
  ] as const)(
    'polis %s об одной записи — %s; другая лежит, эту доводит повтор',
    async (_name, _said, refusal, level) => {
      weeks.refuse(refusal, GOAL);

      expect(await runAt(MONDAY)).toMatchObject({ processed: 1, failed: 1 });
      expect(env.ctx.logs.map((it) => it.level)).toStrictEqual([level]);
      expect(await statusOf()).toBe('pending');
      expect(await statusOf(topIdOf)).toBe('sent');

      weeks.restore();
      await runAt(MONDAY + 10 * MINUTE);
      expect(await statusOf()).toBe('sent');
    },
  );

  it('слова в polis уже другие — лежит первая запись', async () => {
    weeks.accepted.push({
      reportId: idOf,
      polisId: POLIS,
      goalId: GOAL,
      personId: USER,
      from: FROM,
      to: TO,
      text: 'Прежние слова.',
    });

    expect(await runAt(MONDAY)).toMatchObject({ failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(weeks.accepted[0]?.text).toBe('Прежние слова.');
  });

  it('поздно для polis — пропуск, больше не пишем', async () => {
    weeks.refuse(ReportErrors.DAY_LATE.make({ latest: FROM }));

    await runAt(MONDAY);
    await runAt(MONDAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(weeks.sent).toHaveLength(2);
  });
});

describe('Недели и дни студента — разные задания', () => {
  it('воскресенье, начатое v0.40.0 (отметка без рода), неделю в цели студента не закрывает', async () => {
    const { kind: _, ...row } = expectOk(
      StudentReportAr.create(
        {
          uuid: StudentReportId.projectDay(STUDENT, GOAL, TO),
          kind: 'projectDay',
          studentId: STUDENT,
          streamId: STREAM,
          projectId: INTRO,
          goalId: GOAL,
          day: TO,
        },
        MONDAY,
      ),
    ).snapshot();
    env.studentReports.seed({ ...row, report: { status: 'sent' } });

    await runAt(MONDAY + HOUR);

    expect(said()).toStrictEqual([
      [GOAL, TEXT],
      [TOP, TOP_TEXT],
    ]);
  });

  it('начатую неделю дневное задание не повторяет и не закрывает, и наоборот', async () => {
    const reports = new ReportsStub();
    const facades = new ModuleFacades([reports.facade]);
    const daily = new SyncStudentReportsJob(
      { ...env.deps, facades },
      StreamModuleDef,
    );
    const sunday = MONDAY - 12 * HOUR;
    env.seedStudents(student({ steps: [done(STEP_1, sunday, sunday)] }));
    weeks.refuse(silent());
    reports.refuse('recordAppReport', silent());
    await runAt(MONDAY);
    const handle = () =>
      daily.handle(Trace.forJob(SyncStudentReportsJobDef)).then(expectOk);

    expect(await handle()).toMatchObject({ failed: 2 });
    expect(await runAt(MONDAY)).toMatchObject({ failed: 2 });

    reports.restore();
    await handle();
    const dayId = StudentReportId.projectDay(STUDENT, GOAL, TO);
    expect(await statusOf(dayId)).toBe('sent');
    expect(await statusOf()).toBe('pending');
    expect(reports.inputs).toHaveLength(2);
  });
});
