import { TEST_SCHOOL } from '@o-scl/assembly';
import { testUuid } from 'dmg-core/testing';
import {
  type BotApiCall,
  type BotChatLine,
  TelegramWorld,
} from 'dmg-ui/tg-bot/testing';
import { DevMode } from '../../scripts/dev-mode';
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
    const { world, guests, adminTelegramIds = [], dev } = options;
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
      let devMode: DevMode | undefined;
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
          const app = assembleTestApp(fixtures, world, {
            eventBus: ports.bus,
            clock: devMode?.clock ?? ports.clock,
          });
          return app;
        },
        bot: (app, ports) =>
          new OpenSchoolNode({
            app,
            ports,
            logger,
            adminTelegramIds,
            dev: devMode,
          }),
        persons: { ...people, ...guests },
        personUuid: (key, person: SchoolPersonData) =>
          person.uuid ?? testUuid(key),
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
