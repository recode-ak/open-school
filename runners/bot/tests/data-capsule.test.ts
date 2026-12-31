import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ConsoleLogger,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import { InProcEventBus } from 'dmg-core/app';
import { SettlingBus } from 'dmg-core/testing';
import { DataCapsule } from './helpers/data-capsule';
import { OpenSchoolWorld } from './helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from './helpers/open-school-world.types';
import { createTestApp, type TestApp } from './helpers/test-app';
import { waitUntil } from './helpers/wait-until';

// Капсула данных: записи релиза 0.5.0 читаются текущим кодом, беседа
// продолжается; файлы сессий прежнего механизма лежат рядом и не мешают.
// Капсулу не перегенерировать (README).

const CAPSULE = join(import.meta.dir, 'fixtures', 'data-capsule');
const DB = join(CAPSULE, 'db');
const OPLOG_SCRIPT = join(import.meta.dir, '../../../scripts/oplog.ts');
// Таймаут тестов с дочерним `bun run oplog` (Bun.spawnSync): по умолчанию 5 с раз не хватило под нагрузкой
// гейта (loadavg ≈ 4,7, «Гигиена тестов»). Замер 2026-12-18, 8 ядер: 8 процессов × 20 прогонов — худшее
// 224 мс; 24 × 20 — 847 мс; 4 × 15 одновременно с `bun run check` (loadavg 6,6) — 518 мс; убитых нет.
// Запас ×2 от худшего — 1,7 с, поэтому пол 15 с: редкий простой дочернего процесса, не его обычная цена.
const OPLOG_TEST_TIMEOUT_MS = 15_000;

/** Гость: беседа школы открыта на отзывах (1/3). */
const SCHOOL = 'guest';
/** Кандидат: в истории чата карточка курса прежнего механизма и его сессия в `db/bot`. */
const LEGACY = 'candidate';
const JOB = 'inactivitySweep';
/** Прогон Job в капсуле: 2026-11-25 18:59:59.990 UTC. */
const CAPSULE_JOB_RUN = Date.UTC(2026, 10, 25, 18, 59, 59, 990);
/** Сутки спустя после 19:00: запуск 2026-11-26 упущен. */
const AFTER_MISSED_RUN = Date.UTC(2026, 10, 26, 20);
const HUB_TITLE = `🏫 ${TEST_SCHOOL.name}`;
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';
const STALE = 'Кнопка устарела.';

const lineOf = (person: SchoolPerson, messageId: number) =>
  person.lines().find((line) => line.message_id === messageId);

describe('Капсула 0.5.0: беседа школы продолжается, кнопки прежнего механизма устарели', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('data-capsule', { rounds: true });
    await DataCapsule.at(CAPSULE).mount(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  // Отзывов в капсуле было три, стало два: третий — из окна, которое ещё
  // открыто, а круг до «Готово» обоих слов не показывает.
  // Вид экрана отзывов сменился намеренно (0.7.0, общая карточка отзыва):
  // первое нажатие на старом сообщении — «Экран обновился.» и свежий вид той
  // же карточки (D-UI-46), второе листает. Решение Нурболата, 2026-11-27.
  test('«След. ▶️» на отзывах из капсулы правит то же сообщение — «Экран обновился.», затем отзыв 2/2', async () => {
    const school = world.person(SCHOOL);
    const reviews = school.last();
    expect(reviews.text).toContain('Отзывы о школе · 1/3');

    await school.press('След. ▶️');

    expect(lineOf(school, reviews.message_id)?.edits).toBe(1);
    expect(school.last().message_id).toBe(reviews.message_id);
    expect(school.last().text).toContain('Экран обновился.');
    expect(school.last().text).toContain('Отзывы о школе · 1/2');

    await school.press('След. ▶️');

    expect(lineOf(school, reviews.message_id)?.edits).toBe(2);
    expect(school.last().text).toContain('2/2');
  });

  test('«Назад» на отзывах из капсулы — хаб школы', async () => {
    const school = world.person(SCHOOL);

    await school.press('Назад');

    expect(school.last().text).toContain(HUB_TITLE);
  });

  test('текст при экране школы из капсулы — беседа отвечает, что текста не ждёт, экран на месте', async () => {
    const school = world.person(SCHOOL);

    await school.say('привет');

    expect(school.last().text).toBe(
      'Сейчас я не жду текста, поэтому сообщение не принято — его никто не прочтёт. Выбери кнопку выше.',
    );
    expect(school.place().text).toContain('Отзывы о школе');
  });

  // Сообщение и сессия прежнего механизма пережили выкладку: кнопка со старым
  // кодом и штампом — не переход «к ближайшему экрану», а «Кнопка устарела.»
  // и меню; сообщение остаётся как было.
  test('«1. Синтаксис» карточки курса из капсулы — «Кнопка устарела.» и меню беседы; карточка не тронута', async () => {
    const legacy = world.person(LEGACY);
    const card = legacy.last();
    expect(card.text).toContain('Курс 1/');

    await legacy.press('1. Синтаксис');

    expect(legacy.answer()).toBe(STALE);
    expect(legacy.last().message_id).not.toBe(card.message_id);
    expect(legacy.last().text).toContain(MENU_HINT);
    expect(lineOf(legacy, card.message_id)).toEqual(card);
  });
});

describe('Капсула 0.5.0: лог операций читается `bun run oplog`', () => {
  let dbDir: string;

  beforeEach(async () => {
    dbDir = await mkdtemp(join(tmpdir(), 'data-capsule-oplog-'));
    await cp(join(DB, 'oplog'), join(dbDir, 'oplog'), { recursive: true });
  });

  afterEach(() => rm(dbDir, { recursive: true, force: true }));

  const oplog = (args: string[]) => {
    const proc = Bun.spawnSync(
      [process.execPath, 'run', OPLOG_SCRIPT, ...args],
      {
        env: { ...process.env, DB_DIR: dbDir },
      },
    );
    return { code: proc.exitCode, stdout: proc.stdout.toString() };
  };

  test(
    '--op inactivitySweep --json — запись прогона Job: вид, итог, событие и запись агрегата',
    () => {
      const res = oplog(['--op', JOB, '--json']);

      expect(res.code).toBe(0);
      const rows = res.stdout
        .trimEnd()
        .split('\n')
        .map((line) => JSON.parse(line));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        at: CAPSULE_JOB_RUN,
        module: 'stream',
        op: JOB,
        kind: 'job',
        result: { ok: true, output: { processed: 1, failed: 0 } },
        writes: [{ aggregate: 'student', from: 0, to: 1 }],
      });
      expect(rows[0].events.map((e: { name: string }) => e.name)).toContain(
        'stream.student.inactivityWarning',
      );
    },
    OPLOG_TEST_TIMEOUT_MS,
  );

  test(
    '--request tg:5 — лента цепочки апдейта старого механизма: каталог курсов',
    () => {
      const res = oplog(['--request', 'tg:5']);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain('course.listCourses');
      expect(res.stdout).toContain('wish.listUserWishes');
      expect(res.stdout).not.toContain(`stream.${JOB}`);
    },
    OPLOG_TEST_TIMEOUT_MS,
  );
});

describe('Капсула 0.5.0: история прогонов Job читается планировщиком', () => {
  /** Часы обоих приложений: фикстур и планировщика. */
  const clock = () => AFTER_MISSED_RUN;
  let app: TestApp;
  let scheduler: OpenSchoolApp | undefined;
  let bus: SettlingBus | undefined;

  beforeEach(async () => {
    app = await createTestApp('data-capsule-job', undefined, {
      clock,
    });
  });

  afterEach(async () => {
    // Порядок уборки (D-149): прогоны и их история, затем реакции, затем каталог.
    await scheduler?.stop();
    await bus?.delivered();
    scheduler = undefined;
    bus = undefined;
    await app.cleanup();
  });

  const startScheduler = () => {
    const logger = new ConsoleLogger();
    bus = new SettlingBus(new InProcEventBus(logger));
    scheduler = new OpenSchoolApp(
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
    scheduler.start();
  };

  const lastRun = async (): Promise<number | undefined> => {
    const file = join(app.fixtures.dbDir, 'jobs', 'last-runs.json');
    if (!existsSync(file)) return undefined;
    const parsed = JSON.parse(await readFile(file, 'utf8')) as {
      lastRuns: Record<string, number>;
    };
    return parsed.lastRuns[JOB];
  };

  test('прогон из капсулы прочитан: упущенный запуск догоняется сразу после старта', async () => {
    await cp(join(DB, 'jobs'), join(app.fixtures.dbDir, 'jobs'), {
      recursive: true,
    });
    expect(await lastRun()).toBe(CAPSULE_JOB_RUN);

    startScheduler();
    await waitUntil(async () => (await lastRun()) === AFTER_MISSED_RUN);

    expect(await lastRun()).toBe(AFTER_MISSED_RUN);
  });

  // Контроль предыдущего теста: догон — следствие прочитанной истории.
  test('без истории прогонов тот же старт не прогоняет Job до 19:00', async () => {
    startScheduler();
    await Bun.sleep(100);

    expect(await lastRun()).toBeUndefined();
  });
});
