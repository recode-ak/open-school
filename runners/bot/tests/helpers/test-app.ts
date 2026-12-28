import type { OpenSchoolApp, OpenSchoolCallerResolver } from '@o-scl/assembly';
import { PolisExamples, TestOpenSchoolApp } from '@o-scl/assembly/testing';
import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import {
  GetUserByTelegramIdUcDef,
  UserModuleDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import {
  type AnyModuleDef,
  type DomainError,
  type Result,
  SystemCaller,
  type Timestamp,
  UserCaller,
} from 'dmg-core';
import {
  type Clock,
  type EventBus,
  type JobReport,
  JobSchedulePlanner,
  Trace,
} from 'dmg-core/app';
import { expectOk, testTrace } from 'dmg-core/testing';
import { getWorld, type WorldDefinition } from '../worlds';
import { deterministicUuid } from '../worlds/uuid';
import type { FixturePaths } from './fixture-loader';
import { cleanupFixtures, loadFixtures } from './fixture-loader';
import { ForwardedStreamTopics } from './forwarded-stream-topics';

/**
 * Актор бота в тестах: зарегистрированный пользователь. Гостя регистрирует
 * `TelegramGuests`.
 */
export type TestActor = UserCaller<OpenSchoolSubject>;

/** Запись человека мира; личка — какой её знает резолвер. */
export type TestAccount = UserView & {
  /** Нет — неизвестно: участник не заведён или бот о личке не знает. */
  readonly directChannel: ReturnType<OpenSchoolSubject['directChannel']>;
};

/** От чьего имени тесты читают учётную запись человека. */
const SYSTEM = new SystemCaller({
  kind: 'app',
  module: 'open-school-bot-tests',
  name: 'accountOf',
});

export interface TestApp {
  /** Полноценный ApiApp со всеми модулями */
  apiApp: OpenSchoolApp['apiApp'];
  /** Общая шина событий (та же, что внутри apiApp) — подписки тестов мира */
  eventBus: EventBus;
  /** Та же шина: `delivered()` — реакции на опубликованное доставлены, без пауз */
  bus: TestOpenSchoolApp['bus'];
  /** Резолвер `Caller` приложения — субъект команд DMG из stories */
  callers: OpenSchoolCallerResolver;
  /** Модель агента: `stop()` — новых вопросов не брать */
  agent: OpenSchoolApp['agent'];
  /** Счёт агента и запись недели — на диске */
  settled: () => Promise<void>;
  /** Порт тем потоков: боевой бот привязывает к нему адаптер, повторная сборка заменяет цель */
  streamTopics: ForwardedStreamTopics;
  /** Репозиторий желаний — для проверки статусов в тестах */
  wishRepo: TestOpenSchoolApp['wishRepo'];
  /** Репозиторий кампаний peer-review — проверка создания кампаний ER */
  reviewCampaignRepo: TestOpenSchoolApp['reviewCampaignRepo'];
  /** Репозиторий отзывов peer-review — проверка сохранённых отзывов UC */
  reviewRepo: TestOpenSchoolApp['reviewRepo'];
  /** Разовый прогон Job модуля DMG вне расписания */
  runJob<M extends AnyModuleDef>(
    module: M,
    job: M['jobs'][number],
  ): Promise<Result<JobReport, DomainError>>;
  /**
   * Актор бота по telegramId фикстуры: `Caller` — боевым резолвером
   * приложения; не человек (`UserCaller`) — ошибка теста.
   */
  userByTelegramId(telegramId: number): Promise<TestActor>;
  /**
   * Учётная запись человека, прочитанная от системы, рядом личка — от
   * резолвера; незнакомый — `undefined`.
   */
  accountOf(telegramId: number): Promise<TestAccount | undefined>;
  /** Часы приложения: по ним идут модули, задания и экраны. */
  now: Clock;
  /**
   * Задания, чей срок наступил между `before` и часами приложения, — по
   * одному, как у боевого планировщика; отказ и сорванные записи — исключение.
   */
  runDueJobs(before: Timestamp): Promise<void>;
  /** Пути к временным фикстурам */
  fixtures: FixturePaths;
  /** Дожидается реакций шины, затем удаляет временную директорию с фикстурами */
  cleanup: () => Promise<void>;
}

/** Якорь мира: `anchorDate` определения (по имени — из реестра) или реальное «сейчас». */
export function worldAnchor(
  world: string | WorldDefinition = 'core-education',
): Date {
  const def = typeof world === 'string' ? getWorld(world) : world;
  return def?.anchorDate ?? new Date();
}

/** uuid'ы людей мира по ключам: uuid человека или детерминированный. */
function personIds(
  def: WorldDefinition | undefined,
  keys: readonly string[],
): string[] {
  const persons = def?.persons ?? [];
  return [...keys].map((key) => {
    const person = persons.find((p) => p.key === key);
    return person?.uuid ?? deterministicUuid(`person:${key}`);
  });
}

/**
 * Менторы школы мира: явные `mentors` и владельцы потоков — такому списку
 * `TestOpenSchoolApp` отдаёт права школы.
 */
function worldMentorIds(
  world: string | WorldDefinition = 'core-education',
): string[] {
  const def = typeof world === 'string' ? getWorld(world) : world;
  const keys = new Set(def?.mentors ?? []);
  for (const stream of def?.streams ?? []) keys.add(stream.mentorKey);
  return personIds(def, [...keys]);
}

/** Организаторы школы мира; мир их не задал — список `TEST_SCHOOL`. */
function worldOrganizerIds(
  world: string | WorldDefinition = 'core-education',
): string[] | undefined {
  const def = typeof world === 'string' ? getWorld(world) : world;
  return def?.organizers ? personIds(def, def.organizers) : undefined;
}

/**
 * Приложение над уже загруженными фикстурами `fixtures` мира `world`; `ports` —
 * шина и часы мира бота (`OpenSchoolWorld`), иначе свои.
 */
export function assembleTestApp(
  fixtures: FixturePaths,
  world?: string | WorldDefinition,
  ports: ConstructorParameters<typeof TestOpenSchoolApp>[2] = {},
): TestApp {
  const organizerIds = worldOrganizerIds(world);
  const { app, bus, wishRepo, reviewCampaignRepo, reviewRepo } =
    new TestOpenSchoolApp(
      fixtures.dbDir,
      {
        mentorIds: worldMentorIds(world),
        ...(organizerIds ? { organizerIds } : {}),
        ...(ports?.openPolis ? { polis: PolisExamples.SCHOOL } : {}),
      },
      ports,
    );

  // Слот привязывается один раз; сборки бота меняют цель пересылки
  const streamTopics = new ForwardedStreamTopics();
  app.streamTopics.bind(streamTopics);

  return {
    apiApp: app.apiApp,
    eventBus: app.eventBus,
    now: app.now,
    bus,
    callers: app.callers,
    agent: app.agent,
    settled: () => app.settled(),
    streamTopics,
    runJob: (module, job) => app.apiApp.runJob(module, job, Trace.forJob(job)),
    runDueJobs: async (before) => {
      const planner = new JobSchedulePlanner();
      for (const module of app.modules) {
        for (const job of module.jobs) {
          if (planner.nextRunAfter(job.schedule, before) > app.now()) continue;
          const done = await app.apiApp.runJob(module, job, Trace.forJob(job));
          if (!done.ok) throw new Error(`${job.name}: ${done.error.code}`);
          const { failed } = done.value;
          if (failed > 0) throw new Error(`${job.name}: не записано ${failed}`);
        }
      }
    },
    wishRepo,
    reviewCampaignRepo,
    reviewRepo,
    userByTelegramId: async (telegramId) => {
      const trace = testTrace();
      const caller = expectOk(
        await app.callers.resolveByTelegramId(telegramId, trace),
      );
      if (!(caller instanceof UserCaller)) {
        throw new Error(`Нет пользователя фикстуры tg=${telegramId}`);
      }
      return caller;
    },
    accountOf: async (telegramId) => {
      const trace = testTrace();
      const caller = expectOk(
        await app.callers.resolveByTelegramId(telegramId, trace),
      );
      if (!(caller instanceof UserCaller)) return undefined;
      const account = await app.apiApp.dispatch(
        UserModuleDef,
        GetUserByTelegramIdUcDef.command({ telegramId }),
        SYSTEM,
        trace,
      );
      if (!account.ok) throw new Error(`Нет записи: ${account.error.code}`);
      return {
        ...account.value,
        directChannel: caller.user.directChannel(),
      };
    },
    fixtures,
    cleanup: async () => {
      // Реакции, пережившие тест, пишут в каталог мира: ждём их до удаления
      try {
        await bus.delivered();
        await app.settled();
      } finally {
        await cleanupFixtures(fixtures);
      }
    },
  };
}

/**
 * Боевая сборка приложения (`OpenSchoolApp`, D-50) над временной копией фикстур
 * мира: `dbDir` — каталог фикстур, раскладка `<dbDir>/…` та же, что у бота.
 * Репозитории желаний и peer-review и фасад курсов — второй экземпляр над
 * теми же файлами (без кеша): тесты проверяют ими сохранённое состояние.
 *
 * @param tag — метка для временной директории (обычно имя describe-блока)
 * @param world — имя или определение мира (по умолчанию `core-education`)
 * @param opts.clock — часы приложения (порт сборки); нет — системные. Якорь
 *   относительных дат фикстур (`T-2d`) — `worldAnchor(world)`
 */
export async function createTestApp(
  tag?: string,
  world?: string | WorldDefinition,
  opts: { clock?: Clock } = {},
): Promise<TestApp> {
  const fixtures = await loadFixtures(tag, world);
  return assembleTestApp(fixtures, world, opts);
}
