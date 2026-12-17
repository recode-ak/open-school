import { type Logger, LogLevel, TEST_SCHOOL } from '@o-scl/assembly';
import { MemoryLogger } from 'dmg-core/testing';
import { TelegramLinks } from 'dmg-ui/tg-bot';
import {
  type BotChatLine,
  MemoryBotApi,
  TestUpdates,
} from 'dmg-ui/tg-bot/testing';
import { Bot } from 'grammy';
import type { Update, UserFromGetMe } from 'grammy/types';
import {
  createDevPersonaPanel,
  type DevPersonaPanel,
} from '../../scripts/dev-persona';
import type { BotContext } from '../../src/context';
import { LogLevelCommand } from '../../src/infra/log-level-command';
import { FileConversationStore } from '../../src/ui/file-conversation-store';
import { FileLinkStore } from '../../src/ui/file-link-store';
import { GrammyBotApi } from '../../src/ui/grammy-bot-api';
import { OpenSchoolBot } from '../../src/ui/open-school-bot';
import {
  OPEN_SCHOOL_BOT_CONVERSATIONS,
  OPEN_SCHOOL_BOT_LINKS,
} from '../../src/ui/open-school-bot.const';
import { UpdateDispatcher } from '../../src/ui/update-dispatcher';
import type { WorldDefinition } from '../worlds';
import { createTestApp, type TestApp } from './test-app';

/** Бот-админ мира `core-education`: от его имени регистрируются гости. */
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';

const BOT_INFO: UserFromGetMe = {
  // Тот же id, что у `TestUpdates` (`botAdded`/`botRemoved`): иначе `my_chat_member` — чужой бот.
  id: 7_350_007_777,
  is_bot: true,
  first_name: 'Open School',
  username: 'open_school_test_bot',
  can_join_groups: true,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
};

/** Лог мира: записи — как у `MemoryLogger`, уровень — запоминается и ничего не отсекает. */
class WorldLogger extends MemoryLogger implements Logger {
  private level = LogLevel.DEBUG;

  setLogLevel(level: LogLevel): void {
    this.level = level;
  }

  getLogLevel(): LogLevel {
    return this.level;
  }

  setSourceLevel(): void {}
}

/** Предел кругов `settled()`: реакции, которые порождают друг друга без конца, — ошибка теста. */
const MAX_SETTLE_ROUNDS = 100;

/** Что переживает перезапуск: приложение, Telegram (журнал и счётчики) и лог. */
type WorldParts = {
  readonly app: TestApp;
  readonly api: MemoryBotApi;
  readonly updates: TestUpdates;
  readonly logger: WorldLogger;
  /** Администраторы `/log_level`. */
  readonly adminTelegramIds: readonly number[];
  /** dev-чат подмены личности; нет — без подмены. */
  readonly dev?: number;
};

/** Собранный процесс бота: умирает при перезапуске. */
type BotProcess = {
  readonly bot: Bot<BotContext>;
  readonly openSchool: OpenSchoolBot;
};

/** `callback_data` кнопки `label` сообщения. */
export function buttonData(line: BotChatLine, label: string): string {
  const found = line.keyboard
    .flat()
    .find((b) => b.text === label && 'callback_data' in b);
  if (found === undefined || !('callback_data' in found)) {
    throw new Error(`нет кнопки «${label}»`);
  }
  return found.callback_data;
}

/** Человек мира: его личный чат с ботом. */
export class BotPerson {
  constructor(
    /** Мир человека: покой мира (`settled()`) — из помощников, у которых есть только человек. */
    readonly world: BotWorld,
    readonly chat: number,
  ) {}

  say(text: string): Promise<void> {
    return this.world.receive(this.world.updates.text(this.chat, text));
  }

  /** Нажатие кнопки `label` последнего сообщения, где она нажимаема; возвращает это сообщение. */
  async press(label: string): Promise<BotChatLine> {
    const line = this.lines().findLast((l) =>
      l.keyboard.flat().some((b) => b.text === label && 'callback_data' in b),
    );
    if (line === undefined) throw new Error(`нет кнопки «${label}» в чате`);
    await this.tap(buttonData(line, label), line.message_id);
    return line;
  }

  /** Нажатие с заданными данными на сообщении `messageId`. */
  tap(data: string, messageId: number): Promise<void> {
    return this.world.receive(
      this.world.updates.press(this.chat, data, messageId),
    );
  }

  /** Нажатие этого человека на сообщении `messageId` группы `group`. */
  tapInGroup(group: number, data: string, messageId: number): Promise<void> {
    const update = this.world.updates.press(this.chat, data, messageId);
    const message = {
      ...update.callback_query.message,
      chat: { id: group, type: 'supergroup', title: 'Группа' },
    };
    return this.world.receive({
      ...update,
      callback_query: { ...update.callback_query, message },
    });
  }

  /**
   * Нажатие кнопки `label`, чья правка сообщения задержана до `release`:
   * разрешается, когда правка уже в журнале; `done` — конец нажатия.
   */
  async pressHeld(label: string): Promise<{
    readonly done: Promise<BotChatLine>;
    readonly release: () => void;
  }> {
    const release = this.world.api.holdOn('editMessageText');
    const line = this.lines().findLast((l) =>
      l.keyboard.flat().some((b) => b.text === label && 'callback_data' in b),
    );
    const done = this.press(label);
    await this.world.api.reached((journal) =>
      journal.some(
        (c) =>
          c.method === 'editMessageText' &&
          c.params.message_id === line?.message_id,
      ),
    );
    return { done, release };
  }

  lines(): readonly BotChatLine[] {
    return this.world.api.chat(this.chat);
  }

  last(): BotChatLine {
    const line = this.lines().at(-1);
    if (line === undefined) throw new Error('чат пуст');
    return line;
  }
}

/**
 * Боевая сборка бота на grammy с подменённым транспортом: беседы пишут в
 * `MemoryBotApi`, апдейт — `bot.handleUpdate`, приём — `UpdateDispatcher`.
 * Беседы и ссылки — файлы в `dbDir` мира. Перезапуск — пересборка процесса на тех же файлах и том же Telegram.
 */
export class BotWorld {
  private constructor(
    private readonly parts: WorldParts,
    private readonly running: BotProcess,
  ) {}

  /**
   * Мир над временной копией фикстур (`world` — по умолчанию `core-education`);
   * `dev` — чат подмены личности; `clock` — управляемые часы (`world.app.clock`),
   * старт с якоря мира, если `startAt` не задан.
   */
  static async create(
    tag: string,
    options: {
      readonly dev?: number;
      readonly adminTelegramIds?: readonly number[];
      readonly world?: string | WorldDefinition;
      readonly clock?: { readonly startAt?: number | Date };
    } = {},
  ): Promise<BotWorld> {
    const parts: WorldParts = {
      app:
        options.clock === undefined
          ? await createTestApp(tag, options.world)
          : await createTestApp(tag, options.world, {
              clock: options.clock,
            }),
      api: new MemoryBotApi(),
      updates: new TestUpdates(),
      logger: new WorldLogger(),
      adminTelegramIds: options.adminTelegramIds ?? [],
      ...(options.dev !== undefined ? { dev: options.dev } : {}),
    };
    return new BotWorld(parts, await BotWorld.start(parts));
  }

  /** Приложение мира: диспетчер UC и шина событий над фикстурами. */
  get app(): TestApp {
    return this.parts.app;
  }

  get api(): MemoryBotApi {
    return this.parts.api;
  }

  get updates(): TestUpdates {
    return this.parts.updates;
  }

  get logger(): MemoryLogger {
    return this.parts.logger;
  }

  /** Каталог данных мира (`DB_DIR` бота). */
  get dbDir(): string {
    return this.parts.app.fixtures.dbDir;
  }

  /** Каталог снимков бесед. */
  get conversations(): string {
    return `${this.dbDir}/${OPEN_SCHOOL_BOT_CONVERSATIONS}`;
  }

  person(chat: number): BotPerson {
    return new BotPerson(this, chat);
  }

  /** Текст последнего ответа на нажатие. */
  lastAnswer(): string | undefined {
    const call = this.api.journal.findLast(
      (c) => c.method === 'answerCallbackQuery',
    );
    return call?.method === 'answerCallbackQuery'
      ? call.params.text
      : undefined;
  }

  /** Апдейт боту; беседы не дожидаемся. */
  async send(update: unknown): Promise<void> {
    await this.running.bot.handleUpdate(update as Update);
  }

  /** Апдейт боту и всё, что беседы приняли. */
  async receive(update: unknown): Promise<void> {
    await this.send(update);
    await this.running.openSchool.settled();
  }

  /**
   * Мир осел: реакции шины доставлены, беседы отработали; повтор, пока одно
   * порождает другое. Вместо паузы «больше ничего не придёт»: всё, что бот
   * отправит через шину и беседы в ответ на уже случившееся, к возврату — в
   * журнале Telegram. Граница: отправку по таймеру или иному источнику мимо
   * шины и бесед не ждёт — такой источник надо ждать здесь же.
   */
  async settled(): Promise<void> {
    for (let round = 0; round < MAX_SETTLE_ROUNDS; round++) {
      await this.parts.app.bus.delivered();
      await this.running.openSchool.settled();
      if (this.parts.app.bus.idle) return;
    }
    throw new Error(`BotWorld: мир не оседает за ${MAX_SETTLE_ROUNDS} кругов`);
  }

  /** Перезапуск процесса: те же файлы, тот же Telegram. */
  async restart(): Promise<BotWorld> {
    await this.stop();
    return new BotWorld(this.parts, await BotWorld.start(this.parts));
  }

  /** Мир оседает, процесс останавливается, каталог мира удаляется. */
  async cleanup(): Promise<void> {
    try {
      await this.settled();
    } finally {
      // Сбой ожидания не срывает уборку: процесс и каталог мира — всегда
      await this.stop();
      await this.parts.app.cleanup();
    }
  }

  private async stop(): Promise<void> {
    await this.running.openSchool.close();
  }

  /** Сборка процесса в порядке боевой: беседы, затем диспетчер апдейтов. */
  private static async start(parts: WorldParts): Promise<BotProcess> {
    const { app, api, logger } = parts;
    const bot = BotWorld.bot(api);
    const panel: DevPersonaPanel | undefined =
      parts.dev === undefined ? undefined : createDevPersonaPanel(parts.dev);
    const grammyApi = new GrammyBotApi(bot.api);
    const openSchool = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api: panel ? panel.wrapBotApi(grammyApi) : grammyApi,
      bot: BOT_INFO.id,
      store: new FileConversationStore(
        `${app.fixtures.dbDir}/${OPEN_SCHOOL_BOT_CONVERSATIONS}`,
      ),
      logger,
      botAdminUuid: BOT_ADMIN_UUID,
      links: {
        store: new FileLinkStore(
          `${app.fixtures.dbDir}/${OPEN_SCHOOL_BOT_LINKS}`,
        ),
        url: TelegramLinks.url(BOT_INFO.username),
      },
    });
    openSchool.start();
    UpdateDispatcher.install(bot, {
      bot: openSchool,
      communityChat: String(TEST_SCHOOL.communityGroup.id),
      studentChat: String(TEST_SCHOOL.studentGroup.id),
      logger,
      admin: new LogLevelCommand({
        adminTelegramIds: parts.adminTelegramIds,
        logger,
      }),
      ...(panel ? { dev: panel } : {}),
    });
    return { bot, openSchool };
  }

  /** Бот grammy, чей транспорт — `MemoryBotApi`: `api` и `api.raw` идут через тот же преобразователь. */
  private static bot(memory: MemoryBotApi): Bot<BotContext> {
    const bot = new Bot<BotContext>('1:TEST', { botInfo: BOT_INFO });
    const methods = memory as unknown as Record<
      string,
      ((payload: unknown) => Promise<unknown>) | undefined
    >;
    bot.api.config.use((_prev, method, payload) => {
      const call = methods[method];
      if (typeof call !== 'function') {
        throw new Error(`MemoryBotApi: нет метода ${method}`);
      }
      return call.call(memory, payload) as never;
    });
    return bot;
  }
}
