import { GetTelegramNicksUcDef } from '@o-scl/domain/user/contract';
import type { TelegramNicksRead } from './telegram-nicks.types';

/**
 * Ники Telegram людей экрана: одно чтение на всех, дальше — ник каждого.
 * Декоративны: отказ чтения — ников нет, экран открыт.
 *
 * @see ./telegram-nicks.test.ts
 */
export class TelegramNicks {
  private constructor(private readonly byUser: ReadonlyMap<string, string>) {}

  /** Читает ники — тем же списком uuid, что и самих людей. */
  static async read(
    read: TelegramNicksRead,
    userIds: readonly string[],
  ): Promise<TelegramNicks> {
    const answer = await read(GetTelegramNicksUcDef, { userIds: [...userIds] });
    const nicks = answer.ok ? answer.value.nicks : [];
    return new TelegramNicks(
      new Map(nicks.map(({ userId, nick }) => [userId, nick])),
    );
  }

  /** Ник человека; нет ника или чтение отказало — `undefined`. */
  of(userId: string): string | undefined {
    return this.byUser.get(userId);
  }
}
