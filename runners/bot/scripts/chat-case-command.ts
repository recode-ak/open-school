import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { liveWalk } from 'dmg-ui/tg-bot/live';
import type { ChatCase } from 'dmg-ui/tg-bot/testing';
import { OpenSchoolWorld } from '../tests/helpers/open-school-world';
import { getWorld, listWorldNames } from '../tests/worlds';
import type { ChatCaseWalk } from './chat-case-command.types';

/**
 * Кейс живого прогона из файла: предпрогон в мире школы и скрипт панели.
 * Файл экспортирует `chatCase: ChatCase`; форму кейса сверяет `dmg-ui` —
 * до первого шага и до сборки скрипта.
 */
export class ChatCaseCommand {
  private constructor(private readonly chatCase: ChatCase) {}

  /** Кейс из файла; путь — от текущего каталога. */
  static async load(file: string): Promise<ChatCaseCommand> {
    const full = path.resolve(file);
    if (!existsSync(full)) throw new Error(`Кейс: файла «${file}» нет`);
    const module: { chatCase?: ChatCase } = await import(
      pathToFileURL(full).href
    );
    if (module.chatCase === undefined) {
      throw new Error(`Кейс: «${file}» не экспортирует chatCase`);
    }
    return new ChatCaseCommand(module.chatCase);
  }

  /**
   * Предпрогон в мире данных `worldName`. Неудача шага — не исключение:
   * `failure` с её текстом и стенограмма до неё.
   */
  async walk(worldName: string): Promise<ChatCaseWalk> {
    if (getWorld(worldName) === undefined) {
      throw new Error(
        `Кейс: мира «${worldName}» нет; есть: ${listWorldNames().join(', ')}`,
      );
    }
    const world = await OpenSchoolWorld.create('chat-case', {
      world: worldName,
    });
    try {
      return { transcript: (await world.walk(this.chatCase)).transcript };
    } catch (error) {
      return {
        transcript: world.transcript(),
        failure: error instanceof Error ? error.message : String(error),
      };
    } finally {
      await world.cleanup();
    }
  }

  /** Скрипт панели для вкладки web Telegram с чатом dev-бота. */
  live(): string {
    return liveWalk(this.chatCase);
  }
}
