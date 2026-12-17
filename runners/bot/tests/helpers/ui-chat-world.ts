import { TEST_SCHOOL } from '@o-scl/assembly';
import { MemoryLogger } from 'dmg-core/testing';
import { MemoryConversationStore } from 'dmg-ui/chat-ui';
import { MemoryUiObserver } from 'dmg-ui/testing';
import {
  type BotApiCall,
  type BotChatLine,
  MemoryBotApi,
  TestUpdates,
} from 'dmg-ui/tg-bot/testing';
import { OpenSchoolBot } from '../../src/ui/open-school-bot';
import type { WorldDefinition } from '../worlds';
import { createTestApp, type TestApp } from './test-app';

/** id самого бота (`getMe`): не совпадает с telegramId людей миров. */
const BOT = 7350009000;

/** Бот-админ мира: от его имени регистрируются гости. */
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';

/**
 * Собеседник беседы мира: его чат в подставном порту Bot API и нажатия
 * кнопок по подписи (последнее сообщение с такой кнопкой).
 */
export class UiChatPerson {
  constructor(
    private readonly world: UiChatWorld,
    readonly chat: number,
  ) {}

  /** Текст или команда в личный чат с ботом. */
  say(text: string): Promise<void> {
    return this.world.receiveText(this.chat, text);
  }

  /** Сообщения чата глазами собеседника. */
  lines(): readonly BotChatLine[] {
    return this.world.api.chat(this.chat);
  }

  /** Последнее сообщение чата. */
  last(): BotChatLine {
    const line = this.lines().at(-1);
    if (line === undefined) throw new Error('чат пуст');
    return line;
  }

  /** Живое место — последнее сообщение с нажимаемой кнопкой. */
  place(): BotChatLine {
    const line = this.lines().findLast((l) =>
      l.keyboard.flat().some((button) => 'callback_data' in button),
    );
    if (line === undefined) throw new Error('живого места нет');
    return line;
  }

  /** Подписи кнопок живого места. */
  labels(): string[] {
    return this.place().keyboard.flatMap((row) =>
      row.map((button) => button.text),
    );
  }

  /**
   * Нажатие кнопки `label` в последнем сообщении чата, где она нажимаема
   * (как `BotPerson.press`): к одному событию могут прийти несколько
   * сообщений с кнопками, порядок их доставки не гарантирован. Возвращает
   * сообщение нажатия.
   */
  async press(label: string): Promise<BotChatLine> {
    const line = this.lines().findLast((l) =>
      l.keyboard.flat().some((b) => b.text === label && 'callback_data' in b),
    );
    const button = line?.keyboard
      .flat()
      .find((b) => b.text === label && 'callback_data' in b);
    if (
      line === undefined ||
      button === undefined ||
      !('callback_data' in button)
    ) {
      throw new Error(`нет кнопки «${label}» в чате`);
    }
    await this.world.receivePress(
      this.chat,
      button.callback_data,
      line.message_id,
    );
    return line;
  }

  /** Вызовы порта в этот чат, кроме ответов на нажатия и команд меню. */
  calls(): BotApiCall[] {
    return this.world.api.journal.filter(
      (call) =>
        call.method !== 'answerCallbackQuery' &&
        call.method !== 'setMyCommands' &&
        call.params.chat_id === this.chat,
    );
  }
}

/** Предел кругов `settled()`: реакции, которые порождают друг друга без конца, — ошибка теста. */
const MAX_SETTLE_ROUNDS = 100;

/**
 * Мир сценария UI на порте Bot API: боевая сборка приложения над
 * фикстурами мира (`createTestApp`) и боевой узел `OpenSchoolBot` на
 * `MemoryBotApi` и беседах в памяти. `requestId` и эпохи ссылок —
 * счётчики (channel-package.md §8); остальные порты — тестовые.
 */
export class UiChatWorld {
  readonly api = new MemoryBotApi();
  readonly logger = new MemoryLogger();
  readonly observer = new MemoryUiObserver();
  /** Построитель апдейтов мира: `update_id` общий, растёт с каждым. */
  readonly updates = new TestUpdates();
  private readonly bot: OpenSchoolBot;
  private requests = 0;
  private epochs = 0;

  private constructor(readonly app: TestApp) {
    this.bot = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api: this.api,
      bot: BOT,
      store: new MemoryConversationStore(),
      logger: this.logger,
      botAdminUuid: BOT_ADMIN_UUID,
      observer: this.observer,
      requestIds: () => {
        this.requests += 1;
        return `r-${this.requests}`;
      },
      epochs: () => {
        this.epochs += 1;
        return `e${String(this.epochs).padStart(4, '0')}`;
      },
    });
    this.bot.start();
  }

  /** Мир над временной копией фикстур мира `world` (по умолчанию `core-education`). */
  static async create(
    tag: string,
    world?: string | WorldDefinition,
  ): Promise<UiChatWorld> {
    return new UiChatWorld(await createTestApp(tag, world));
  }

  /** Собеседник с личным чатом `telegramId`. */
  person(telegramId: number): UiChatPerson {
    return new UiChatPerson(this, telegramId);
  }

  async receiveText(chat: number, text: string): Promise<void> {
    await this.bot.receive(this.updates.text(chat, text));
    await this.bot.settled();
  }

  async receivePress(
    chat: number,
    data: string,
    messageId: number,
  ): Promise<void> {
    await this.bot.receive(this.updates.press(chat, data, messageId));
    await this.bot.settled();
  }

  /** Сырой апдейт узлу бота и всё, что беседы приняли: нестандартные нажатия, повтор `update_id`. */
  async receive(update: unknown): Promise<void> {
    await this.bot.receive(update);
    await this.bot.settled();
  }

  /**
   * Мир осел: реакции шины доставлены, беседы отработали; повтор, пока одно
   * порождает другое — вместо паузы «больше ничего не придёт». Граница:
   * отправку по таймеру или иному источнику мимо шины и бесед не ждёт —
   * такой источник надо ждать здесь же.
   */
  async settled(): Promise<void> {
    for (let round = 0; round < MAX_SETTLE_ROUNDS; round++) {
      await this.app.bus.delivered();
      await this.bot.settled();
      if (this.app.bus.idle) return;
    }
    throw new Error(
      `UiChatWorld: мир не оседает за ${MAX_SETTLE_ROUNDS} кругов`,
    );
  }

  /** Мир оседает, бот закрывается, каталог мира удаляется. */
  async cleanup(): Promise<void> {
    try {
      await this.settled();
    } finally {
      // Сбой ожидания не срывает уборку: бот и каталог мира — всегда
      await this.bot.close();
      await this.app.cleanup();
    }
  }
}
