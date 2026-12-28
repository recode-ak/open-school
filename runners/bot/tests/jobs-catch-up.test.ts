import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ConsoleLogger,
  DATA_FILES,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import {
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  NoticeStreamStartsJobDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef } from '@o-scl/domain/task/contract';
import { GuestCaller, SystemCaller } from 'dmg-core';
import { InProcEventBus } from 'dmg-core/app';
import { expectOk, SettlingBus, testTrace } from 'dmg-core/testing';
import { createTestApp, type TestApp, worldAnchor } from './helpers/test-app';
import { waitUntil } from './helpers/wait-until';

// Подъём после простоя: 09:00 и час сверки упущены, планировщик догоняет все
// задания разом. Задания пишут одни и те же задачи — прогоны идут по одному:
// сверка и «день старта» не открывают одну задачу дважды, сводка не срывается
// на задаче, которую в ту же минуту закрывает сверка.

/** Поля отметки на диске, которые читает тест. */
type StoredMark = { readonly key: string; readonly remindedAt?: number };
/** Открытая задача «пора запустить» в polis. */
type StartDue = { readonly key: string; readonly taskId: string };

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

/** От чьего имени задачи лежат в polis до подъёма. */
const SYSTEM = new SystemCaller({
  kind: 'job',
  module: 'stream',
  name: SyncStreamTasksJobDef.name,
});

describe('Догон заданий после простоя: задачи пишутся по очереди', () => {
  let app: TestApp;
  let time: number;
  /** Часы обоих приложений: посева и поднятого после простоя. */
  const clock = () => time;
  let school: OpenSchoolApp | undefined;
  let bus: SettlingBus | undefined;

  const marksFile = () => join(app.fixtures.dbDir, DATA_FILES['task-mark']);
  const runsFile = () => join(app.fixtures.dbDir, 'jobs', 'last-runs.json');

  const startDueTasks = async (
    from: OpenSchoolApp['apiApp'],
  ): Promise<StartDue[]> =>
    expectOk(
      await from.dispatch(
        ProjectsModuleDef,
        ListAppTasksUcDef.command({
          app: SCHOOL_APP,
          kind: STREAM_TASK_KINDS.startDue,
        }),
        new GuestCaller(),
        testTrace(),
      ),
    ).flatMap(({ taskId, app }) => (app ? [{ taskId, key: app.key }] : []));

  /**
   * Подъём бота: все `JOBS` просрочены на двое суток; ждёт их прогоны и
   * реакции. `seed` — что лежало в polis до подъёма. Возвращает открытые
   * задачи «пора запустить» после догона.
   */
  const catchUp = async (
    seed: (from: OpenSchoolApp) => Promise<void> = async () => {},
  ): Promise<StartDue[]> => {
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
    await seed(school);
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
    return startDueTasks(school.apiApp);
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
      const keys = (await catchUp()).map((task) => task.key);
      expect(keys.length).toBeGreaterThan(0);
      expect(keys).toEqual([...new Set(keys)]);
    },
    TEST_MS,
  );

  test(
    'устаревшую задачу закрывает сверка, сводка о живой задаче уходит тем же утром',
    async () => {
      expectOk(await app.runJob(StreamModuleDef, NoticeStreamStartsJobDef));
      const [live] = await startDueTasks(app.apiApp);
      if (live === undefined)
        throw new Error('в мире нет потока, которому пора');
      // Потока у второй задачи нет, а событие закрытия потеряно.
      const stale = crypto.randomUUID();

      const after = await catchUp(async (from) => {
        for (const key of [live.key, stale]) {
          const task = OpenAppTaskUcDef.command({
            kind: STREAM_TASK_KINDS.startDue,
            key,
            text: 'Запустить поток',
            refs: { streamId: key },
            personIds: TEST_SCHOOL.mentors.slice(0, 1),
            polisId: from.school.polis.id,
            since: time,
          });
          expectOk(
            await from.apiApp.dispatch(
              ProjectsModuleDef,
              task,
              SYSTEM,
              testTrace(),
            ),
          );
        }
        await bus?.delivered();
        time += 4 * DAY;
      });

      const keys = after.map(({ key }) => key);
      expect(keys).toContain(live.key);
      expect(keys).not.toContain(stale);
      const marks: StoredMark[] = await Bun.file(marksFile()).json();
      expect(
        marks
          .filter(({ remindedAt }) => remindedAt !== undefined)
          .map((m) => m.key),
      ).toContain(live.key);
    },
    TEST_MS,
  );
});
