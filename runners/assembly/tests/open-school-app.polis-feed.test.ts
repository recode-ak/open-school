import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { GroupParticipantId } from '@o-scl/be-stream';
import {
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import { TaskMarkEvents } from '@o-scl/domain/task/contract';
import { GuestCaller } from 'dmg-core';
import { InProcEventBus, MemoryFeed } from 'dmg-core/app';
import {
  expectOk,
  SettlingBus,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company, polisEvents } from 'open-polis/connect';
import { OpenSchoolApp, TEST_SCHOOL, usersSource } from '../src';
import { SilentLogger } from '../src/testing/silent-logger';
import { PolisService } from './polis-service';

// Вести живого polis идут шиной: сборка читает её после `start()`, первым делом
// сверяет дела, а о каждом новом деле говорит человеку один раз — и после
// перезапуска. Саму шину и её обрывы держат тесты `dmg-core`.

const HOUR = 60 * 60_000;
const ORGANIZER = testUuid('person:организатор');
const APPLICANT = testUuid('person:заявитель');
const PARTICIPANTS = 'streams/group-participants.json';

let tmp: TempDir;
let polis: PolisService;
let feed: MemoryFeed;
let apps: { app: OpenSchoolApp; bus: SettlingBus }[];
let told: string[];

const start = (): OpenSchoolApp => {
  const logger = new SilentLogger();
  const bus = new SettlingBus(new InProcEventBus(logger));
  bus.subscribe(TaskMarkEvents.opened, async ({ payload }) => {
    told.push(`${payload.kind} ${payload.executorId}`);
  });
  const app = new OpenSchoolApp(
    {
      mode: 'test',
      dbDir: tmp.path,
      users: usersSource(tmp.path, undefined),
      openPolis: polis.source,
      feed,
      communityGroup: { id: 1, url: 'https://t.me/comm' },
      studentGroup: { id: 2, inviteUrl: 'https://t.me/stud' },
    },
    {
      logger,
      eventBus: bus,
      // Задания не успевают: дела сверяет чтение шины
      jobStartDelayMs: 60_000,
      school: { organizers: [ORGANIZER], polis: TEST_SCHOOL.polis },
    },
  );
  apps.push({ app, bus });
  app.start();
  return app;
};

/** Дела школы, какими их видит polis. */
const inPolis = async (app: OpenSchoolApp) =>
  expectOk(
    await app.apiApp.dispatch(
      ProjectsModuleDef,
      ListAppTasksUcDef.command({ app: SCHOOL_APP }),
      new GuestCaller(),
      testTrace(),
    ),
  );

const until = async <T>(read: () => Promise<T | undefined>): Promise<T> => {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const found = await read();
    if (found !== undefined) return found;
    await Bun.sleep(20);
  }
  throw new Error('не дождались');
};

type Task = Awaited<ReturnType<typeof inPolis>>[number];

/** Весть «человека позвали в дело», как её отдаёт шина polis. */
const call = async ({ taskId, app }: Task) => {
  const notice = TaskNoticeEvents.opened.make({
    app: SCHOOL_APP,
    taskId,
    polisId: TEST_SCHOOL.polis.id,
    personId: ORGANIZER,
    ...(app && { kind: app.kind, key: app.key, refs: app.refs }),
  });
  await feed.put(polisEvents.name, {
    ...notice,
    eventId: crypto.randomUUID(),
    occurredAt: Date.now(),
    aggregateId: taskId,
    ...testTrace().toEnvelope(),
  });
};

beforeEach(async () => {
  tmp = TempDir.create('open-school-app-polis-feed-');
  apps = [];
  told = [];
  await mkdir(join(tmp.path, 'streams'), { recursive: true });
  const at = Date.now() - 5 * HOUR;
  await Bun.write(
    join(tmp.path, PARTICIPANTS),
    JSON.stringify([
      {
        uuid: GroupParticipantId.of(TEST_SCHOOL.id, APPLICANT),
        userId: APPLICANT,
        createdAt: at,
        updatedAt: at,
        version: 0,
        request: { status: 'pending', requestedAt: at },
      },
    ]),
  );
  polis = new PolisService(
    [
      company({
        polisId: TEST_SCHOOL.polis.id,
        name: 'U7 School',
        ownerApp: SCHOOL_APP,
        leader: { personId: ORGANIZER, name: 'Организатор' },
        members: [{ personId: APPLICANT, name: 'Заявитель', voice: false }],
      }),
    ],
    Date.now,
  );
  feed = new MemoryFeed({ clock: Date.now, alive: [polisEvents.name] });
});

afterEach(async () => {
  for (const { app, bus } of apps) {
    await app.stop();
    await bus.delivered();
  }
  await polis.stop();
  tmp.dispose();
});

describe('OpenSchoolApp: вести polis', () => {
  test('первый запуск: дела, о которых polis не знал, заводит сверка — до любых вестей', async () => {
    const app = start();

    const [task] = await until(async () => {
      const tasks = await inPolis(app);
      return tasks.length > 0 ? tasks : undefined;
    });

    expect(task?.app?.kind).toBe('stream.groupJoinRequest');
    expect(told).toEqual([]);
  });

  test('весть о новом деле: человеку говорят один раз — и на повтор, и после перезапуска', async () => {
    const first = start();
    const task = await until(async () => (await inPolis(first))[0]);
    // Закладка поставлена: вести с этого места школа не пропустит
    await until(async () =>
      (await Bun.file(join(tmp.path, 'feed/polis.json')).exists())
        ? true
        : undefined,
    );

    await call(task);
    await until(async () => (told.length > 0 ? told : undefined));
    await first.stop();
    // Пока школа стояла, polis повторил ту же весть другим событием
    await call(task);
    start();
    await Bun.sleep(300);
    await call(task);
    await Bun.sleep(2500);

    expect(told).toEqual([`stream.groupJoinRequest ${ORGANIZER}`]);
  }, 20_000);
});
