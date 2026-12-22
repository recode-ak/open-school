import type { UserPublicView } from '@o-scl/domain/user/contract';
import type { PersonVo } from '@o-scl/ui';

/**
 * Человек для строк экранов и уведомлений: из профиля идут только поля показа.
 * Telegram-идентификатор, роли и признак личного канала не идут никуда. Ник
 * экран читает отдельно — `TelegramNicks`.
 *
 * @see ./profile-person.test.ts
 */
export class ProfilePerson {
  private constructor() {}

  /**
   * Поля показа профиля и ник; необязательные — только если они есть. Без
   * аргумента `nick` берётся ник профиля — для экранов, которые ещё не читают
   * ники сами.
   */
  static of(
    user: UserPublicView,
    nick: string | undefined = user.nick,
  ): PersonVo {
    return {
      uuid: user.uuid,
      name: user.name,
      ...(nick === undefined ? {} : { nick }),
      ...(user.nameSource === undefined ? {} : { nameSource: user.nameSource }),
    };
  }
}
