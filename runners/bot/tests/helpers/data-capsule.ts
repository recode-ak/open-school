import { expect } from 'bun:test';
import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../../src/ui/open-school-bot.const';
import type { SchoolWorld } from './open-school-world.types';

/** Каталог бесед в раскладке 0.5.0: капсула хранит именно её. */
const CAPSULE_CONVERSATIONS = 'conversations/open-school-bot';

type TelegramSide = {
  readonly chats: Readonly<Record<string, readonly BotChatLine[]>>;
};

/**
 * Что сделать с беседами капсулы до старта бота: тест правит снимок прежней
 * версии синтетическим ключом, не трогая файлы капсулы.
 */
export type ConversationsPrepare = (conversations: string) => Promise<void>;

/**
 * Капсула данных релиза 0.5.0: беседы, сессия бота и журнал Telegram прошлой
 * жизни бота разворачиваются в мир теста, затем бот перезапускается.
 */
export class DataCapsule {
  private constructor(private readonly dir: string) {}

  static at(dir: string): DataCapsule {
    return new DataCapsule(dir);
  }

  /** Раскладка капсулы: `db/conversations`, `db/bot`, `telegram.json`. */
  async mount(
    world: SchoolWorld,
    prepare?: ConversationsPrepare,
  ): Promise<void> {
    const { dbDir } = world.core.app.fixtures;
    const conversations = join(dbDir, OPEN_SCHOOL_BOT_CONVERSATIONS);
    await cp(join(this.dir, 'db', CAPSULE_CONVERSATIONS), conversations, {
      recursive: true,
    });
    await cp(join(this.dir, 'db', 'bot'), join(dbDir, 'bot'), {
      recursive: true,
    });
    await prepare?.(conversations);
    await this.replayTelegram(world);
    await world.restart();
  }

  /**
   * Telegram помнит сообщения прошлой жизни бота: те же id, текст и кнопки.
   * Ломается стенд, а не капсула: нумерация `message_id` в подставном Telegram
   * изменилась, и ссылки беседы из капсулы указывают мимо.
   */
  private async replayTelegram(world: SchoolWorld): Promise<void> {
    const telegram = (await Bun.file(
      join(this.dir, 'telegram.json'),
    ).json()) as TelegramSide;
    for (const [chat, lines] of Object.entries(telegram.chats)) {
      for (const line of lines) {
        const sent = await world.telegram.sendMessage({
          chat_id: Number(chat),
          text: line.text,
          entities: line.entities,
          reply_markup: { inline_keyboard: line.keyboard },
        });
        const issued = sent.ok
          ? (sent.result as { message_id?: number }).message_id
          : undefined;
        expect(
          issued,
          `СТЕНД СЛОМАН, не капсула: подставной Telegram выдал message_id ${issued}, а в telegram.json у чата ${chat} — ${line.message_id}`,
        ).toBe(line.message_id);
      }
    }
  }
}
