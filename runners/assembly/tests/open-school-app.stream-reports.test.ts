import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  ActivateStreamUcDef,
  CompleteStepUcDef,
  CreateStreamUcDef,
  EnrollStudentUcDef,
  EraseStreamRecordUcDef,
  EraseStudentReportUcDef,
  ListStreamRecordsUcDef,
  ListStudentReportsUcDef,
  StartSessionUcDef,
  StreamModuleDef,
  SyncStreamReportsJobDef,
  SyncStudentReportsJobDef,
} from '@o-scl/domain/stream/contract';
import type { Command } from 'dmg-core';
import { InProcEventBus, Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  MemoryLogger,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import { TestOpenSchoolApp } from '../src/testing';
import { HoldingBus } from './holding-bus';
import { PolisService } from './polis-service';

// Итог дня потока и запись о дне студента против настоящего polis на своём порту: записал, повторил,
// стёр, прочитал. Права, повтор по id и стирание решает сам polis. Отказы по
// одному — у тестов be-stream.

const DAY = 24 * 60 * 60_000;
/** 1 июня, 15:00 по поясу школы. */
const T0 = Date.UTC(2026, 5, 1, 10);
const STUDY_DAY = '2026-06-01';
const PARENT = testUuid('polis:U7 School');
const MODULE = testUuid('module');
const LESSON = testUuid('lesson');
const STEP = testUuid('step');
const MENTOR = testUuid('person:ментор');
const ANNA = testUuid('person:анна');
const PEOPLE = { ментор: MENTOR, анна: ANNA };
const TEXT =
  'Занимался один человек. Закончен один урок, закончен один учебный проект.';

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

const sync = async () =>
  expectOk(
    await world.app.apiApp.runJob(
      StreamModuleDef,
      SyncStreamReportsJobDef,
      Trace.forJob(SyncStreamReportsJobDef),
    ),
  );
const records = async () =>
  expectOk(await act(MENTOR, ListStreamRecordsUcDef.command({ streamId })))
    .records;
const erase = async () =>
  expectOk(
    await act(
      MENTOR,
      EraseStreamRecordUcDef.command({ streamId, day: STUDY_DAY }),
    ),
  );

const syncStudents = async () =>
  expectOk(
    await world.app.apiApp.runJob(
      StreamModuleDef,
      SyncStudentReportsJobDef,
      Trace.forJob(SyncStudentReportsJobDef),
    ),
  );
const annaReports = async () =>
  expectOk(await act(ANNA, ListStudentReportsUcDef.command({ studentId })))
    .records;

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
  test('записал, прочитал; повторный прогон второй записи не делает', async () => {
    await sync();
    await sync();

    expect(await records()).toMatchObject([
      {
        day: STUDY_DAY,
        state: 'shown',
        canErase: true,
        text: TEXT,
      },
    ]);
  });

  test('ответ polis потерян — повтор с тем же id, запись одна', async () => {
    polis.lose(({ uc }) => uc === 'recordAppReport');
    expect(await sync()).toMatchObject({ failed: 1 });

    polis.restore();
    expect(await sync()).toMatchObject({ processed: 1, failed: 0 });
    expect(await records()).toHaveLength(1);
  });

  test('стереть: сначала просьба, ночью — стёрто у polis', async () => {
    await sync();

    await erase();
    expect(await records()).toMatchObject([
      { state: 'erasing', canErase: false },
    ]);

    await sync();
    await sync();
    const [record] = await records();
    expect(record).toMatchObject({ state: 'erased', canErase: false });
    expect(record?.text).toBeUndefined();
  });
});

describe('Запись о дне студента в polis', () => {
  const OWN = {
    day: STUDY_DAY,
    project: 'Введение',
    state: 'shown',
    text: 'Закончен последний урок «Урок 1», 1 шаг. Учебный проект сделан.',
  };

  test('в закрытую цель проекта: видна студенту, среди итогов потока её нет; повтор второй не делает', async () => {
    await syncStudents();
    expect(await syncStudents()).toMatchObject({ processed: 0, failed: 0 });

    expect(await annaReports()).toMatchObject([OWN]);
    await sync();
    expect(await records()).toMatchObject([{ text: TEXT, canErase: true }]);
  });

  test('ответ polis потерян — повтор с тем же id, запись одна', async () => {
    polis.lose(({ uc }) => uc === 'recordAppReport');
    expect(await syncStudents()).toMatchObject({ failed: 1 });

    polis.restore();
    expect(await syncStudents()).toMatchObject({ processed: 1, failed: 0 });
    expect(await annaReports()).toHaveLength(1);
  });

  test('стереть вправе только студент; стёрто — слов нет', async () => {
    await syncStudents();
    const [own] = await annaReports();
    if (!own) throw new Error('записи нет');
    const erase = EraseStudentReportUcDef.command({
      studentId,
      goalId: own.goalId,
      day: own.day,
    });

    expectErr(await act(MENTOR, erase), 'ACCESS_DENIED');
    expectErr(
      await act(MENTOR, ListStudentReportsUcDef.command({ studentId })),
      'ACCESS_DENIED',
    );
    expectOk(await act(ANNA, erase));
    expect(await annaReports()).toMatchObject([{ state: 'erasing' }]);

    await syncStudents();
    await syncStudents();
    const [erased] = await annaReports();
    expect(erased).toMatchObject({ state: 'erased' });
    expect(erased?.text).toBeUndefined();
    const files = new Bun.Glob('**/*').scan({ cwd: tmp.path, dot: true });
    let oplog = 0;
    for await (const file of files) {
      if (file.endsWith('.jsonl')) oplog++;
      expect(await Bun.file(join(tmp.path, file)).text()).not.toContain(
        OWN.text,
      );
    }
    expect(oplog).toBeGreaterThan(0);
  });
});
