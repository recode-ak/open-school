import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DerivedPolisIds } from '@o-scl/be-stream';
import {
  GetParticipantsUcDef,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  ActivateStreamUcDef,
  CompleteStreamUcDef,
  EnrollStudentUcDef,
  ListOwnStudentsUcDef,
  ListStreamsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { type Command, GuestCaller, type OutputOf } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import type { OpenPolisSource } from 'open-polis/connect';
import { PolisExamples } from '../src/examples/polis-examples';
import {
  STREAM_EXAMPLES_FILE,
  STREAM_RECORDS_FILE,
  STUDENT_EXAMPLES_FILE,
  TestOpenSchoolApp,
} from '../src/testing';

// Мир без сервиса polis: участие прежних записей сборка заносит в polis в
// памяти. И мир, где сервис есть, а полис школы не назван.

const T0 = Date.UTC(2026, 5, 1, 10);
const DAY = 24 * 60 * 60_000;
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const MENTOR = testUuid('person:ментор');
const NEWCOMER = testUuid('person:новый');
const STEP = testUuid('step');
const OPEN = testUuid('stream:набор');
const RUNNING = testUuid('stream:идёт');
const CLOSED = testUuid('stream:завершён');
const ARCHIVED = testUuid('stream:архив');
const LAST = testUuid('stream:пора завершать');
const STREAMS = 'streams/streams.json';
const STUDENTS = 'streams/students.json';
const RECORDS = 'streams/student-records.json';

const stream = (
  uuid: string,
  title: string,
  status: string,
  more: object = {},
) => ({
  uuid,
  schoolId: SCHOOL,
  title,
  description: 'Поток',
  mentorId: MENTOR,
  moduleId: testUuid('module'),
  startDate: T0,
  status,
  contentSnapshot: [
    {
      projectId: testUuid('project'),
      projectTitle: 'Введение',
      lessons: [
        {
          lessonId: testUuid('lesson'),
          lessonTitle: 'Урок 1',
          stepIds: [STEP],
        },
      ],
    },
  ],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...more,
});

const STREAM_ROWS = [
  stream(OPEN, 'Набор', 'enrollment'),
  stream(RUNNING, 'Идёт', 'active', { launchedAt: T0 }),
  stream(CLOSED, 'Завершён', 'completed', { completedAt: T0 + 40 * DAY }),
  stream(LAST, 'Пора завершать', 'active', { launchedAt: T0 }),
  // Завершали, когда школа момента ещё не помнила
  stream(ARCHIVED, 'Архив', 'archived', { updatedAt: T0 + 50 * DAY }),
];

type StudentStatus = OutputOf<
  typeof ListOwnStudentsUcDef
>[number]['student']['status'];

/** Прежняя запись: статус и ушедший момент — как их хранила школа. */
const student = (name: string, status: StudentStatus, more: object = {}) => ({
  uuid: testUuid(`student:${name}`),
  userId: testUuid(`person:${name}`),
  streamId: status === 'enrolled' ? OPEN : RUNNING,
  enrolledAt: T0,
  status,
  currentStepId: STEP,
  steps: [{ stepId: STEP, status: 'issued', issuedAt: T0 }],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...more,
});

const LEFT = student('ушёл', 'abandoned', {
  abandonedAt: T0 + 5 * DAY,
  updatedAt: T0 + 5 * DAY,
  abandonDetails: { who: 'self', cause: 'voluntary' },
});
const LAPSED = student('пропал', 'abandoned', {
  abandonDetails: { who: 'platform', cause: 'inactivity' },
  stays: [
    {
      from: T0,
      came: 'self',
      gone: { at: T0 + 14 * DAY, by: 'platform', idleDays: 14 },
    },
  ],
});

const ROWS = [
  student('зачислен', 'enrolled'),
  student('учится', 'active'),
  LEFT,
  LAPSED,
  student('прошёл', 'advanced', { completedAt: T0 + 5 * DAY }),
  student('не освоил', 'not_advanced', { completedAt: T0 + 5 * DAY }),
  student('не прошёл', 'unfinished', { completedAt: T0 + 5 * DAY }),
  student('заявка', 'requested'),
];

let tmp: TempDir;

beforeEach(async () => {
  tmp = TempDir.create('open-school-app-examples-');
  const files = {
    'users/users.json': [MENTOR, NEWCOMER, ...ROWS.map((it) => it.userId)].map(
      (uuid, i) => ({
        uuid,
        name: `Человек ${i + 1}`,
        telegramId: i + 1,
        createdAt: T0,
      }),
    ),
    'members/members.json': [],
    [STREAMS]: STREAM_ROWS,
    [STUDENTS]: ROWS,
  };
  for (const dir of ['users', 'members', 'streams']) {
    await mkdir(join(tmp.path, dir), { recursive: true });
  }
  for (const [file, rows] of Object.entries(files)) {
    await Bun.write(join(tmp.path, file), JSON.stringify(rows));
  }
});

afterEach(() => tmp.dispose());

const build = (openPolis?: OpenPolisSource) =>
  new TestOpenSchoolApp(
    tmp.path,
    { mentorIds: [MENTOR], organizerIds: [] },
    openPolis ? { openPolis } : {},
  );

type StreamUc = (typeof StreamModuleDef)['useCases'][number];

const ask = async <D extends StreamUc>(
  { app }: TestOpenSchoolApp,
  userId: string,
  command: Command<D>,
) => {
  const caller = expectOk(await app.callers.resolve(userId, testTrace()));
  return app.apiApp.dispatch(StreamModuleDef, command, caller, testTrace());
};

const own = async (world: TestOpenSchoolApp, userId: string) =>
  expectOk(await ask(world, userId, ListOwnStudentsUcDef.command({}))).map(
    ({ student: { uuid, status } }) => ({ uuid, status }),
  );

const streams = async (world: TestOpenSchoolApp) =>
  expectOk(await ask(world, MENTOR, ListStreamsUcDef.command({})));

/** Чем в polis кончились участия человека: как, в какой день и почему. */
const departures = async ({ app }: TestOpenSchoolApp, userId: string) => {
  const { polisId } = new DerivedPolisIds(PolisExamples.SCHOOL.id, RUNNING);
  const { participants } = expectOk(
    await app.apiApp.dispatch(
      PolisModuleDef,
      GetParticipantsUcDef.command({ polisId }),
      new GuestCaller(),
      testTrace(),
    ),
  );
  return participants
    .filter(({ person }) => person.personId === userId)
    .flatMap(({ periods }) =>
      periods.map(({ gone }) => [gone?.how, gone?.happened?.day, gone?.basis]),
    );
};

describe('OpenSchoolApp: примеры участия без сервиса polis', () => {
  test('ушедший ушёл и в polis: в свой день, отчисленный — с днями простоя', async () => {
    const world = build();
    await own(world, LEFT.userId);

    expect(await departures(world, LEFT.userId)).toEqual([
      ['ended', '2026-06-06', 'Участие в потоке закончено'],
    ]);
    expect(await departures(world, LAPSED.userId)).toEqual([
      ['ended', '2026-06-15', '14 дней без занятий'],
    ]);
  });

  test('каждая прежняя запись читается со своим статусом, прежний файл и файл школы не тронуты', async () => {
    const world = build();

    const read = [];
    for (const { userId } of ROWS) read.push(...(await own(world, userId)));

    expect(read).toEqual(ROWS.map(({ uuid, status }) => ({ uuid, status })));
    expect(await readFile(join(tmp.path, STUDENTS), 'utf8')).toBe(
      JSON.stringify(ROWS),
    );
    expect(await Bun.file(join(tmp.path, RECORDS)).exists()).toBe(false);
    expect(
      await Bun.file(join(tmp.path, STUDENT_EXAMPLES_FILE)).json(),
    ).toHaveLength(ROWS.length);
  });

  test('в поток с набором можно записаться; перезапуск начинает с примеров', async () => {
    const world = build();

    expectOk(
      await ask(
        world,
        NEWCOMER,
        EnrollStudentUcDef.command({ streamId: OPEN }),
      ),
    );
    await world.bus.delivered();

    expect((await own(world, NEWCOMER)).map((it) => it.status)).toEqual([
      'enrolled',
    ]);
    expect(await own(build(), NEWCOMER)).toEqual([]);
  });
});

describe('OpenSchoolApp: примеры потоков без сервиса polis', () => {
  test('каждый прежний поток читается со своим статусом и ментором; прежний файл и файл школы не тронуты', async () => {
    const world = build();

    expect(
      (await streams(world)).map(({ uuid, status, mentorId }) => ({
        uuid,
        status,
        mentorId,
      })),
    ).toEqual(
      STREAM_ROWS.map(({ uuid, status }) => ({
        uuid,
        status: status as 'active',
        mentorId: MENTOR,
      })),
    );
    expect(await readFile(join(tmp.path, STREAMS), 'utf8')).toBe(
      JSON.stringify(STREAM_ROWS),
    );
    expect(await Bun.file(join(tmp.path, STREAM_RECORDS_FILE)).exists()).toBe(
      false,
    );
    expect(
      await Bun.file(join(tmp.path, STREAM_EXAMPLES_FILE)).json(),
    ).toHaveLength(STREAM_ROWS.length);
  });

  test('момент завершения: свой, а школа его не помнит — последняя перемена', async () => {
    const read = await streams(build());

    expect(
      read.filter((it) => it.completedAt).map((it) => it.completedAt),
    ).toEqual([T0 + 40 * DAY, T0 + 50 * DAY]);
  });

  test('с потоками работают: набор запускается, идущий завершается; перезапуск начинает с примеров', async () => {
    const world = build();

    expectOk(
      await ask(world, MENTOR, ActivateStreamUcDef.command({ streamId: OPEN })),
    );
    expectOk(
      await ask(world, MENTOR, CompleteStreamUcDef.command({ streamId: LAST })),
    );
    await world.bus.delivered();

    const statuses = async (from: TestOpenSchoolApp) =>
      (await streams(from)).map((it) => it.status);
    expect(await statuses(world)).toEqual([
      'active',
      'active',
      'completed',
      'completed',
      'archived',
    ]);
    expect(await statuses(build())).toEqual([
      'enrollment',
      'active',
      'completed',
      'active',
      'archived',
    ]);
    expect(await readFile(join(tmp.path, STREAMS), 'utf8')).toBe(
      JSON.stringify(STREAM_ROWS),
    );
  });
});

describe('OpenSchoolApp: сервис polis есть, а полис школы не назван', () => {
  test('сборка стартует, чтение студентов — ошибка, а не пустой список', async () => {
    // По адресу никого нет: до вызова дело не доходит
    const world = build({ url: 'http://127.0.0.1:9', app: 'open-school' });
    expectErr(
      await ask(world, NEWCOMER, ListOwnStudentsUcDef.command({})),
      'SERVER_INTERNAL',
    );
  });
});
