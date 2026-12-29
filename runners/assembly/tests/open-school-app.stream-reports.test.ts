import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  ListPersonReportsUcDef,
  ListReportsUcDef,
  ListWeeksUcDef,
  ReportsModuleDef,
} from '@o-scl/domain/reports/contract';
import {
  ActivateStreamUcDef,
  CompleteStepUcDef,
  CreateStreamUcDef,
  EnrollStudentUcDef,
  StartSessionUcDef,
  StreamModuleDef,
  SyncStreamReportsJobDef,
  SyncStreamWeeksJobDef,
  SyncStudentReportsJobDef,
  SyncStudentWeeksJobDef,
} from '@o-scl/domain/stream/contract';
import type { Command } from 'dmg-core';
import { InProcEventBus, Trace } from 'dmg-core/app';
import {
  expectOk,
  MemoryLogger,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import { DerivedPolisIds, TestOpenSchoolApp } from '../src/testing';
import { HoldingBus } from './holding-bus';
import { PolisService } from './polis-service';

// Записи о днях и неделях, потока и студента, против настоящего polis на своём порту: записал,
// повторил, прочитал; просьба стереть, оставленная v0.39.0, доводится. Права, повтор по id
// и стирание решает сам polis. Отказы по одному — у тестов be-stream.

const DAY = 24 * 60 * 60_000;
/** Среда 30 декабря 2026, 15:00 по поясу школы. */
const T0 = Date.UTC(2026, 11, 30, 10);
const STUDY_DAY = '2026-12-30';
/** Первая неделя, о которой пишет школа, и понедельник после неё, 0:05. */
const WEEK = { from: '2026-12-28', to: '2027-01-03' };
const MONDAY = Date.UTC(2027, 0, 3, 19, 5);
/** Сколько Анна занималась до конца урока. */
const MINUTES = 25;
const PARENT = testUuid('polis:U7 School');
const MODULE = testUuid('module');
const LESSON = testUuid('lesson');
const STEP = testUuid('step');
const MENTOR = testUuid('person:ментор');
const ANNA = testUuid('person:анна');
const PEOPLE = { ментор: MENTOR, анна: ANNA };
const TEXT =
  'Занимался один человек. Закончен один урок, закончен один учебный проект.';
const OWN_TEXT =
  'Закончен последний урок «Урок 1», 1 шаг. Учебный проект закончен.';
const PROGRAM_TEXT =
  'Закончен проект 1 из 1 «Введение»: 1 шаг. Программа пройдена.';
const PROJECT = 'Введение';
const WEEK_TEXT =
  'Занимался один человек. Закончен один урок и один учебный проект.';
const OWN_WEEK_TEXT =
  'Учебный проект закончен. За неделю — урок «Урок 1», 1 шаг.';

const FILES = {
  'users/users.json': Object.entries(PEOPLE).map(([name, uuid], i) => ({
    uuid,
    name,
    telegramId: i + 1,
    createdAt: T0,
  })),
  'members/members.json': [],
  'courses/modules.json': [
    {
      uuid: MODULE,
      title: 'Алгоритмика: ядро',
      description: 'Основы',
      authorId: MENTOR,
      status: 'published',
      projects: [
        {
          uuid: testUuid('project'),
          title: 'Введение',
          status: 'published',
          lessonIds: [LESSON],
        },
      ],
      createdAt: T0,
    },
  ],
  'courses/lessons.json': [
    {
      uuid: LESSON,
      moduleId: MODULE,
      title: 'Урок 1',
      status: 'published',
      stepIds: [STEP],
      mentorStepIds: [],
      createdAt: T0,
    },
  ],
  'courses/steps.json': [
    {
      uuid: STEP,
      moduleId: MODULE,
      kind: 'text',
      description: 'Шаг',
      content: 'Текст шага',
      status: 'published',
      createdAt: T0,
    },
  ],
};

let tmp: TempDir;
let now: number;
let polis: PolisService;
let world: TestOpenSchoolApp;
let streamId: string;
let studentId: string;

type StreamUc = (typeof StreamModuleDef)['useCases'][number];

async function act<D extends StreamUc>(by: string, command: Command<D>) {
  const { apiApp, callers } = world.app;
  const caller = expectOk(await callers.resolve(by, testTrace()));
  return apiApp.dispatch(StreamModuleDef, command, caller, testTrace());
}

type StreamJob = (typeof StreamModuleDef)['jobs'][number];

const run = async (def: StreamJob) =>
  expectOk(
    await world.app.apiApp.runJob(StreamModuleDef, def, Trace.forJob(def)),
  );
const sync = () => run(SyncStreamReportsJobDef);
const syncStudents = () => run(SyncStudentReportsJobDef);
/** Что лежит в самом polis: итоги потока и записи об Анне. */
const PERIOD = { from: STUDY_DAY, to: STUDY_DAY, timeZone: 'Asia/Oral' };
type Reads = typeof ListReportsUcDef | typeof ListPersonReportsUcDef;
const read = async <D extends Reads>(command: Command<D>) => {
  const { apiApp, callers } = world.app;
  const caller = expectOk(await callers.resolve(ANNA, testTrace()));
  return expectOk(
    await apiApp.dispatch(ReportsModuleDef, command, caller, testTrace()),
  ).entries;
};
const records = async () => {
  const { polisId } = new DerivedPolisIds(PARENT, streamId);
  const entries = await read(ListReportsUcDef.command({ polisId, ...PERIOD }));
  return entries.filter((it) => it.person === undefined);
};
const annaReports = () =>
  read(ListPersonReportsUcDef.command({ personId: ANNA, ...PERIOD }));

/** Её запись в цели учебного проекта. */
const annaProjectReports = async () =>
  (await annaReports()).filter((it) => it.goal?.name === PROJECT);

/** Просьба стереть в файле отметок — такой её оставляет v0.39.0. */
const askedToErase = async (name: string, askedBy: string) => {
  const file = Bun.file(join(tmp.path, 'streams', name));
  const rows = (await file.json()) as object[];
  expect(rows).toHaveLength(1);
  await file.write(
    JSON.stringify(
      rows.map((row) => ({ ...row, report: { status: 'erasing', askedBy } })),
    ),
  );
};
const marksIn = async (name: string) => {
  const rows = (await Bun.file(join(tmp.path, 'streams', name)).json()) as {
    report: { status: string };
  }[];
  return rows.map((row) => row.report.status);
};

/** Поток, в котором Анна вчера прошла урок. */
beforeEach(async () => {
  tmp = TempDir.create('open-school-app-stream-reports-');
  now = T0;
  for (const [file, rows] of Object.entries(FILES)) {
    const path = join(tmp.path, file);
    await mkdir(dirname(path), { recursive: true });
    await Bun.write(path, JSON.stringify(rows));
  }
  polis = new PolisService(
    [
      company({
        polisId: PARENT,
        name: 'U7 School',
        ownerApp: 'open-school',
        leader: { personId: MENTOR, name: 'Ментор' },
      }),
      company({
        polisId: testUuid('polis:люди'),
        name: 'Люди',
        leader: { personId: ANNA, name: 'Анна' },
      }),
    ],
    () => now,
  );
  world = new TestOpenSchoolApp(
    tmp.path,
    {
      mentorIds: [MENTOR],
      organizerIds: [],
      polis: { id: PARENT, namePrefix: 'u7-school' },
    },
    {
      eventBus: new HoldingBus(new InProcEventBus(new MemoryLogger())),
      openPolis: polis.source,
      clock: () => now,
    },
  );
  streamId = expectOk(
    await act(
      MENTOR,
      CreateStreamUcDef.command({
        title: 'Летний поток',
        description: 'Первый поток',
        moduleId: MODULE,
        startDate: T0 + 30 * DAY,
        result: 'Ядро освоено',
      }),
    ),
  ).streamId;
  const enrolled = expectOk(
    await act(ANNA, EnrollStudentUcDef.command({ streamId })),
  );
  if (!('studentId' in enrolled)) throw new Error('не записан');
  studentId = enrolled.studentId;
  const student = { streamId, studentId };
  expectOk(await act(MENTOR, ActivateStreamUcDef.command({ streamId })));
  expectOk(await act(ANNA, StartSessionUcDef.command(student)));
  now = T0 + MINUTES * 60_000;
  expectOk(
    await act(ANNA, CompleteStepUcDef.command({ ...student, stepId: STEP })),
  );
  await world.bus.delivered();
  now = T0 + DAY;
});

afterEach(async () => {
  await world.bus.delivered();
  await polis.stop();
  tmp.dispose();
});

describe('Итог дня потока в polis', () => {
  test('записал; повторный прогон второй записи не делает', async () => {
    await sync();
    await sync();

    expect(await records()).toMatchObject([
      { day: STUDY_DAY, words: { text: TEXT, minutes: MINUTES } },
    ]);
  });

  test('ответ polis потерян — повтор с тем же id, запись одна', async () => {
    polis.lose(({ uc }) => uc === 'recordAppReport');
    expect(await sync()).toMatchObject({ failed: 1 });

    polis.restore();
    expect(await sync()).toMatchObject({ processed: 1, failed: 0 });
    expect(await records()).toHaveLength(1);
  });
});

describe('Запись о дне студента в polis', () => {
  test('в закрытую цель проекта и в цель студента, минуты только в ней, отдельно от итога потока; повтор вторых не делает', async () => {
    await syncStudents();
    expect(await syncStudents()).toMatchObject({ processed: 0, failed: 0 });

    const reports = await annaReports();
    expect(
      reports.map(({ day, goal, words }) => [
        day,
        goal?.name === PROJECT,
        words?.text,
        words?.minutes,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [STUDY_DAY, true, OWN_TEXT, undefined],
        [STUDY_DAY, false, PROGRAM_TEXT, MINUTES],
      ]),
    );
    expect(reports).toHaveLength(2);
    await sync();
    expect(await records()).toMatchObject([{ words: { text: TEXT } }]);
  });

  test('ответы polis потеряны — повтор с теми же id, записей по одной', async () => {
    polis.lose(({ uc }) => uc === 'recordAppReport');
    expect(await syncStudents()).toMatchObject({ failed: 2 });

    polis.restore();
    expect(await syncStudents()).toMatchObject({ processed: 2, failed: 0 });
    expect(await annaReports()).toHaveLength(2);
  });

  test('слов записи у школы нет — ни в файлах, ни в логе операций', async () => {
    await syncStudents();

    let oplog = 0;
    const files = new Bun.Glob('**/*').scan({ cwd: tmp.path, dot: true });
    for await (const file of files) {
      if (file.endsWith('.jsonl')) oplog++;
      const text = await Bun.file(join(tmp.path, file)).text();
      expect(text).not.toContain(OWN_TEXT);
      expect(text).not.toContain(PROGRAM_TEXT);
    }
    expect(oplog).toBeGreaterThan(0);
  });
});

describe('Недели школы в polis', () => {
  const syncWeeks = async () => [
    await run(SyncStreamWeeksJobDef),
    await run(SyncStudentWeeksJobDef),
  ];
  const weeksOf = async (place: { polisId: string } | { goalId: string }) => {
    const { apiApp, callers } = world.app;
    const caller = expectOk(await callers.resolve(ANNA, testTrace()));
    const command = ListWeeksUcDef.command({
      ...place,
      ...WEEK,
      entries: true,
    });
    const res = await apiApp.dispatch(
      ReportsModuleDef,
      command,
      caller,
      testTrace(),
    );
    return expectOk(res).weeks;
  };
  /** Недели трёх мест: проекта потока, учебного проекта и её цели. */
  const places = async () => {
    const { polisId } = new DerivedPolisIds(PARENT, streamId);
    const goals = (await annaReports()).flatMap(({ goal }) => goal ?? []);
    const goalOf = (isProject: boolean) => {
      const goal = goals.find(({ name }) => (name === PROJECT) === isProject);
      if (!goal) throw new Error('цели в записях о днях нет');
      return { goalId: goal.projectId };
    };
    return {
      stream: await weeksOf({ polisId }),
      project: await weeksOf(goalOf(true)),
      student: await weeksOf(goalOf(false)),
    };
  };
  type Weeks = Awaited<ReturnType<typeof weeksOf>>;
  /** О ком и какими словами отчёты и сколько записей по дням. */
  const briefOf = (weeks: Weeks) =>
    weeks.map(({ from, to, reports, days }) => ({
      week: { from, to },
      reports: reports.map((it) => [it.app, it.person?.name, it.words?.text]),
      days: days.map(({ day, count }) => [day, count]),
    }));
  const said = (person: string | undefined, text: string, records: number) => [
    {
      week: WEEK,
      reports: [['open-school', person, text]],
      days: [[STUDY_DAY, records]],
    },
  ];

  beforeEach(async () => {
    await sync();
    await syncStudents();
    now = MONDAY;
  });

  test('в понедельник — три записи о прошлой неделе, у своего места каждая, дни рядом; повтор вторых не делает', async () => {
    expect(await syncWeeks()).toMatchObject([
      { processed: 1, failed: 0 },
      { processed: 2, failed: 0 },
    ]);
    expect(await syncWeeks()).toMatchObject([
      { processed: 0, failed: 0 },
      { processed: 0, failed: 0 },
    ]);

    const { stream, project, student } = await places();
    expect(briefOf(stream)).toEqual(said(undefined, WEEK_TEXT, 3));
    expect(briefOf(project)).toEqual(said('Анна', OWN_WEEK_TEXT, 1));
    // Неделя вложенной цели — только у неё; записи дня внешняя видит обе, различая по `goal`
    expect(briefOf(student)).toEqual(said('Анна', PROGRAM_TEXT, 2));
    const names = student[0]?.days[0]?.entries?.map(({ goal }) => goal?.name);
    expect(new Set(names).size).toBe(2);
    expect(names).toContain(PROJECT);
  });

  test('ответы polis потеряны — повтор с теми же id, записей по одной', async () => {
    polis.lose(({ uc }) => uc === 'recordAppWeek');
    expect(await syncWeeks()).toMatchObject([{ failed: 1 }, { failed: 2 }]);

    polis.restore();
    expect(await syncWeeks()).toMatchObject([
      { processed: 1, failed: 0 },
      { processed: 2, failed: 0 },
    ]);
    const counts = Object.values(await places()).map((weeks) =>
      weeks.map(({ reports }) => reports.length),
    );
    expect(counts).toEqual([[1], [1], [1]]);
  });
});

// Уборка вместе с шагом стирания — D-DEBT-61
describe('просьба стереть из файла v0.39.0', () => {
  test.each([
    ['итог дня потока', 'study-days.json', sync, records],
    [
      'запись о дне студента',
      'student-reports.json',
      syncStudents,
      annaProjectReports,
    ],
  ] as const)(
    '%s: polis молчит — ждёт; ответил — стёрта у polis, снова не пишется',
    async (_, file, write, written) => {
      await write();
      await askedToErase(file, MENTOR);

      polis.fail(({ uc }) => uc === 'eraseReport');
      expect(await write()).toMatchObject({ processed: 0, failed: 1 });
      expect(await marksIn(file)).toEqual(['erasing']);

      polis.restore();
      expect(await write()).toMatchObject({ processed: 1, failed: 0 });
      expect(await write()).toMatchObject({ processed: 0, failed: 0 });
      expect(await marksIn(file)).toEqual(['erased']);
      const [record, ...rest] = await written();
      expect(rest).toEqual([]);
      expect(record).toMatchObject({ day: STUDY_DAY });
      expect(record?.words).toBeUndefined();
    },
  );
});
