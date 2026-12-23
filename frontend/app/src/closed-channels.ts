import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import type { ClosedChannelsRead } from './closed-channels.types';

/**
 * У кого из людей экрана личка бота закрыта: одно чтение на всех, дальше —
 * признак каждого. Пометка декоративна: отказ чтения — закрытых нет ни у
 * кого, экран открыт.
 *
 * @see ./closed-channels.test.ts
 */
export class ClosedChannels {
  private constructor(private readonly closed: ReadonlySet<string>) {}

  /** Читает закрытые лички — тем же списком uuid, что и самих людей. */
  static async read(
    read: ClosedChannelsRead,
    userIds: readonly string[],
  ): Promise<ClosedChannels> {
    const answer = await read(ListClosedChannelsUcDef, {
      userIds: [...userIds],
    });
    return new ClosedChannels(new Set(answer.ok ? answer.value.userIds : []));
  }

  /** Личка человека закрыта; открыта, неизвестна или чтение отказало — `false`. */
  has(userId: string): boolean {
    return this.closed.has(userId);
  }
}
