import { People } from './people';
import type { PeopleRead } from './people.types';

/** Временно: ник — `People.contactOf`; уходит с переводом последнего экрана (т52, Ф1). */
export class TelegramNicks {
  private constructor(private readonly people: People) {}

  static async read(
    read: PeopleRead,
    userIds: readonly string[],
  ): Promise<TelegramNicks> {
    return new TelegramNicks(await People.readOrNone(read, userIds));
  }

  of(userId: string): string | undefined {
    return this.people.contactOf(userId)?.nick;
  }
}
