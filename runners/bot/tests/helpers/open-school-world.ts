import { join } from 'node:path';
import {
  DATA_FILES,
  polisSource,
  TEST_SCHOOL,
  USERS_COPY_FILE,
  usersSource,
} from '@o-scl/assembly';
import {
  STREAM_EXAMPLES_FILE,
  STREAM_RECORDS_FILE,
  STUDENT_EXAMPLES_FILE,
  STUDENT_RECORDS_FILE,
} from '@o-scl/assembly/testing';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testUuid } from 'dmg-core/testing';
import {
  type BotApiCall,
  type BotChatLine,
  TelegramWorld,
} from 'dmg-ui/tg-bot/testing';
import { DevMode } from '../../scripts/dev-mode';
import { deterministicUuid, getWorld, type WorldDefinition } from '../worlds';
import {
  cleanupFixtures,
  type FixturePaths,
  loadFixtures,
} from './fixture-loader';
import { OpenSchoolNode } from './open-school-node';
import type {
  SchoolPerson,
  SchoolPersonData,
  SchoolWorld,
  SchoolWorldOptions,
} from './open-school-world.types';
import { ReviewRounds } from './review-rounds';
import { assembleTestApp, type TestApp, worldAnchor } from './test-app';
import { WorldLogger } from './world-logger';

/** Адрес, по которому никто не ответит. */
const CLOSED_PORT = 'http://127.0.0.1:9';

/**
 * Мир бота школы: `TelegramWorld` пакета над боевой сборкой приложения и
 * копией мира данных. Своего API нет — шаги, люди, часы, перезапуск и
 * стенограмма у мира пакета (`node_modules/dmg-ui/docs/guides/bot-checks.md`).
 * `core.logs` — записи узла бота; модули и задания приложения пишут в консоль.
 */
export class OpenSchoolWorld {
  private constructor() {}

  /** Мир над временной копией фикстур; `tag` — метка каталога. */
  static async create(
    tag: string,
    options: SchoolWorldOptions = {},
  ): Promise<SchoolWorld> {
    const {
      world,
      guests,
      adminTelegramIds = [],
      dev,
      silent,
      silentPolis,
      polis,
      model,
    } = options;
    const people = OpenSchoolWorld.persons(world);
    for (const key of Object.keys(guests ?? {})) {
      if (Object.hasOwn(people, key)) {
        throw new Error(`OpenSchoolWorld: «${key}» уже есть в мире данных`);
      }
    }
    const fixtures = await loadFixtures(tag, world);
    // Перезапуск собирает приложение заново: пишут в каталог все сборки мира.
    const apps: TestApp[] = [];
    const cleanup = async () => {
      for (const app of apps) await app.settled();
      await cleanupFixtures(fixtures);
    };
    try {
      let logger = new WorldLogger();
      let devMode: DevMode | undefined;
      let assemble: (openPolis?: ReturnType<typeof polisSource>) => TestApp;
      let nodes = 0;
      const closed = polisSource(CLOSED_PORT);
      const memory = polis && {
        ...polisSource(undefined),
        get down() {
          return polis.down;
        },
      };
      const users =
        silent &&
        (await OpenSchoolWorld.silentService(
          fixtures.dbDir,
          silent.missing.map((key) => people[key]?.uuid),
        ));
      if (silentPolis) await OpenSchoolWorld.keepStreams(fixtures, world);
      return await TelegramWorld.create({
        app: (ports) => {
          logger = new WorldLogger(ports.logger.records);
          // Как в `main.ts`: dev-режим — до сборки, его часы — часы приложения
          if (dev !== undefined) {
            devMode = new DevMode({
              dev,
              dbDir: fixtures.dbDir,
              zone: TEST_SCHOOL.timeZone,
              logger,
              onShift: (before) => app.runDueJobs(before),
              now: ports.clock,
            });
          }
          assemble = (openPolis) => {
            const app = assembleTestApp(fixtures, world, {
              eventBus: ports.bus,
              clock: devMode?.clock ?? ports.clock,
              ...(users === undefined ? {} : { users }),
              ...(openPolis === undefined ? {} : { openPolis }),
              ...(model === undefined ? {} : { model }),
            });
            apps.push(app);
            return app;
          };
          const app = assemble(silentPolis === 'always' ? closed : memory);
          return app;
        },
        bot: (app, ports) => {
          // Приложение мира одно на все запуски узла: молчащее — рядом с ним
          const isSilenced = silentPolis === 'after-restart' && nodes > 0;
          nodes += 1;
          return new OpenSchoolNode({
            app: isSilenced ? assemble(closed) : app,
            ports,
            logger,
            adminTelegramIds,
            dev: devMode,
          });
        },
        persons: { ...people, ...guests },
        personUuid: (key, person: SchoolPersonData) =>
          person.uuid ?? testUuid(key),
        at: options.at ?? worldAnchor(world).getTime(),
        ...(options.rounds && {
          // До бота: вести о кругах мира людям не нужны
          seed: async ({ app }: { app: TestApp }) => {
            const { peerReview } = app.fixtures;
            await new ReviewRounds(app).seed(peerReview, app.now());
          },
        }),
        onClock: (app, before) => app.runDueJobs(before),
        cleanup,
      });
    } catch (error) {
      // Неверных людей мир пакета отвергает до сборки и уборки
      await cleanup();
      throw error;
    }
  }

  /**
   * Источник-сервис с закрытым портом и копией людей каталога без `missing`.
   * Возраст копии `0`: свежая ответила бы сама, и сбоя тест не увидел бы.
   */
  private static async silentService(
    dbDir: string,
    missing: readonly (string | undefined)[],
  ) {
    const people: { readonly uuid: string }[] = await Bun.file(
      join(dbDir, DATA_FILES.user),
    ).json();
    const copy = join(dbDir, USERS_COPY_FILE);
    const entries = people
      .filter(({ uuid }) => !missing.includes(uuid))
      .map((user) => ({ user, at: 0 }));
    await Bun.write(copy, JSON.stringify(entries));
    return usersSource(dbDir, CLOSED_PORT, copy);
  }

  /**
   * Потоки и записи студентов мира — туда, откуда их берёт школа с сервисом
   * polis: примеры каталога она читает только без него.
   */
  private static async keepStreams(
    fixtures: FixturePaths,
    world: SchoolWorldOptions['world'],
  ): Promise<void> {
    const { runJob } = assembleTestApp(fixtures, world);
    // Примеры ложатся в файлы при первом чтении; начатого в них нет
    expectOk(await runJob(StreamModuleDef, FinishPolisStepsJobDef));
    const file = (name: string) => Bun.file(join(fixtures.dbDir, name));
    await Bun.write(file(STREAM_RECORDS_FILE), file(STREAM_EXAMPLES_FILE));
    await Bun.write(file(STUDENT_RECORDS_FILE), file(STUDENT_EXAMPLES_FILE));
  }

  /** Люди мира данных по ключу — собеседники мира и персоны dev-режима. */
  static persons(
    world: string | WorldDefinition = 'core-education',
  ): Record<string, SchoolPersonData> {
    const def = typeof world === 'string' ? getWorld(world) : world;
    return Object.fromEntries(
      (def?.persons ?? []).map(({ key, name, telegramId, uuid }) => [
        key,
        {
          telegram: telegramId,
          name,
          uuid: uuid ?? deterministicUuid(`person:${key}`),
        },
      ]),
    );
  }

  /** Вызовы порта в чат человека, кроме ответов на нажатия и команд меню. */
  static calls(world: SchoolWorld, person: SchoolPerson): BotApiCall[] {
    return world.telegram.journal.filter(
      (call) =>
        call.method !== 'answerCallbackQuery' &&
        call.method !== 'setMyCommands' &&
        call.params.chat_id === person.data.telegram,
    );
  }

  /** `callback_data` нажимаемой кнопки `label` сообщения `line`; нет — исключение. */
  static buttonData(line: BotChatLine, label: string): string {
    const found = line.keyboard
      .flat()
      .find((button) => button.text === label && 'callback_data' in button);
    if (found === undefined || !('callback_data' in found)) {
      throw new Error(`нет кнопки «${label}»`);
    }
    return found.callback_data;
  }

  /**
   * Нажатие мимо экрана: `data` на сообщении `messageId`, даже если кнопки там
   * уже нет (устаревшая, чужая). Живая кнопка — `person.press` и `pressIn`.
   * Возвращает текст ответа на нажатие: `person.answer()` его не видит.
   */
  static async tap(
    world: SchoolWorld,
    person: SchoolPerson,
    data: string,
    messageId: number,
  ): Promise<string | undefined> {
    const update = world.updates.press(person.data.telegram, data, messageId);
    await world.receive(update);
    for (const call of world.telegram.journal) {
      if (
        call.method === 'answerCallbackQuery' &&
        call.params.callback_query_id === update.callback_query.id
      ) {
        return call.params.text;
      }
    }
    throw new Error('на нажатие нет ответа');
  }
}
