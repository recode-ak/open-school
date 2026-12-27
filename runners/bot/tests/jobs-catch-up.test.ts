import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ConsoleLogger,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import {
  NoticeStreamStartsJobDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef } from '@o-scl/domain/task/contract';
import { InProcEventBus } from 'dmg-core/app';
import { expectOk, SettlingBus } from 'dmg-core/testing';
import { createTestApp, type TestApp, worldAnchor } from './helpers/test-app';
import { waitUntil } from './helpers/wait-until';

// Подъём после простоя: 09:00 и час сверки упущены, планировщик догоняет все
// задания разом. Задания пишут одни и те же задачи — прогоны идут по одному:
// сверка и «день старта» не открывают одну задачу дважды, сводка не срывается
// на задаче, которую в ту же минуту закрывает сверка.

/** Поля записи задачи на диске, которые читает тест. */
type StoredTask = {
  readonly uuid: string;
  readonly kind: string;
  readonly key: string;
  readonly status: string;
  readonly createdAt: number;
  readonly remindedAt?: number;
};

const DAY = 24 * 60 * 60 * 1000;
/** Предел ожидания догона: обычно он идёт десятки мс, на занятой машине — секунды. */
const CATCH_UP_MS = 15_000;
/** Предел теста — с запасом на посев и уборку. */
const TEST_MS = 20_000;
/** Задания, которые пишут задачи потока и встречаются на догоне. */
const JOBS = [
  NoticeStreamStartsJobDef,
  SyncStreamTasksJobDef,
  RemindTasksJobDef,
];

describe('Догон заданий после простоя: задачи пишутся по очереди', () => {
  let app: TestApp;
  let time: number;
  /** Часы обоих приложений: посева и поднятого после простоя. */
  const clock = () => time;
  let school: OpenSchoolApp | undefined;
  let bus: SettlingBus | undefined;

  const tasksFile = () => join(app.fixtures.dbDir, 'task', 'tasks.json');
  const runsFile = () => join(app.fixtures.dbDir, 'jobs', 'last-runs.json');

  const startDueTasks = async (): Promise<StoredTask[]> =>
    ((await Bun.file(tasksFile()).json()) as StoredTask[]).filter(
      (task) => task.kind === STREAM_TASK_KINDS.startDue,
    );

  /** Подъём бота: все `JOBS` просрочены на двое суток; ждёт их прогоны и реакции. */
  const catchUp = async (): Promise<void> => {
    const missed = time - 2 * DAY;
    await mkdir(join(app.fixtures.dbDir, 'jobs'), { recursive: true });
    await Bun.write(
      runsFile(),
      JSON.stringify({
        version: 1,
        lastRuns: Object.fromEntries(JOBS.map((job) => [job.name, missed])),
      }),
    );
    const logger = new ConsoleLogger();
    bus = new SettlingBus(new InProcEventBus(logger));
    school = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir: app.fixtures.dbDir,
        users: usersSource(app.fixtures.dbDir, undefined),
        openPolis: polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      { logger, eventBus: bus, clock, jobStartDelayMs: 0 },
    );
    school.start();
    const caughtUp = async (): Promise<boolean> => {
      const { lastRuns } = (await Bun.file(runsFile()).json()) as {
        lastRuns: Record<string, number>;
      };
      return JOBS.every((job) => (lastRuns[job.name] ?? 0) > missed);
    };
    await waitUntil(caughtUp, CATCH_UP_MS);
    if (!(await caughtUp())) {
      throw new Error(`задания не догнали простой за ${CATCH_UP_MS} мс`);
    }
    await school.stop();
    await bus.delivered();
  };

  beforeEach(async () => {
    time = worldAnchor().getTime();
    app = await createTestApp('jobs-catch-up', undefined, { clock });
  });

  afterEach(async () => {
    // Порядок уборки (D-149): прогоны и их история, затем реакции, затем каталог.
    await school?.stop();
    await bus?.delivered();
    school = undefined;
    bus = undefined;
    await app.cleanup();
  });

  test(
    'день старта наступил за время простоя — у ментора одна задача «пора запустить» на поток',
    async () => {
      await catchUp();

      const keys = (await startDueTasks()).map((task) => task.key);
      expect(keys.length).toBeGreaterThan(0);
      expect(keys).toEqual([...new Set(keys)]);
    },
    TEST_MS,
  );

  test(
    'устаревшую задачу закрывает сверка, сводка о живой задаче уходит тем же утром',
    async () => {
      expectOk(await app.runJob(StreamModuleDef, NoticeStreamStartsJobDef));
      const [live] = await startDueTasks();
      if (live === undefined)
        throw new Error('в мире нет потока, которому пора');
      // Потока у задачи больше нет, а событие закрытия потеряно.
      const stale = {
        ...live,
        uuid: crypto.randomUUID(),
        key: crypto.randomUUID(),
        createdAt: live.createdAt - 1,
      };
      await Bun.write(tasksFile(), JSON.stringify([live, stale]));
      time += 4 * DAY;

      await catchUp();

      const after = new Map((await startDueTasks()).map((t) => [t.uuid, t]));
      expect(after.get(stale.uuid)?.status).toBe('closed');
      expect(after.get(live.uuid)?.remindedAt).toBe(time);
    },
    TEST_MS,
  );
});
