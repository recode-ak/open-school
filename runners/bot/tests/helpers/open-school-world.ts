import { type BotApiCall, TelegramWorld } from 'dmg-ui/tg-bot/testing';
import { deterministicUuid, getWorld, type WorldDefinition } from '../worlds';
import { cleanupFixtures, loadFixtures } from './fixture-loader';
import { OpenSchoolNode } from './open-school-node';
import type {
  SchoolPerson,
  SchoolPersonData,
  SchoolWorld,
  SchoolWorldOptions,
} from './open-school-world.types';
import { assembleTestApp, worldAnchor } from './test-app';
import { WorldLogger } from './world-logger';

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
    const { world, guests, adminTelegramIds = [] } = options;
    const people = OpenSchoolWorld.persons(world);
    for (const key of Object.keys(guests ?? {})) {
      if (Object.hasOwn(people, key)) {
        throw new Error(`OpenSchoolWorld: «${key}» уже есть в мире данных`);
      }
    }
    const fixtures = await loadFixtures(tag, world);
    const cleanup = () => cleanupFixtures(fixtures);
    try {
      let logger = new WorldLogger();
      return await TelegramWorld.create({
        app: (ports) => {
          logger = new WorldLogger(ports.logger.records);
          return assembleTestApp(fixtures, world, {
            eventBus: ports.bus,
            clock: ports.clock,
          });
        },
        bot: (app, ports) =>
          new OpenSchoolNode({ app, ports, logger, adminTelegramIds }),
        persons: { ...people, ...guests },
        at: options.at ?? worldAnchor(world).getTime(),
        onClock: (app, before) => app.runDueJobs(before),
        cleanup,
      });
    } catch (error) {
      // Неверных людей мир пакета отвергает до сборки и уборки
      await cleanup();
      throw error;
    }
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
}
