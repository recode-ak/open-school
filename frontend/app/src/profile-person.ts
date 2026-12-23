import type { UserView } from '@o-scl/domain/user/contract';
import type { PersonVo } from '@o-scl/ui';

/** Временно: человек экрана — `People`; уходит с переводом последнего экрана (т52, Ф1). */
export class ProfilePerson {
  private constructor() {}

  static of(user: UserView, nick?: string): PersonVo {
    return {
      uuid: user.uuid,
      name: user.name,
      ...(nick === undefined ? {} : { nick }),
      ...(user.nameSource === undefined ? {} : { nameSource: user.nameSource }),
    };
  }
}
