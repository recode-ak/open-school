import type { OpenSchoolCallerResolver } from '@o-scl/assembly';
import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { Identified, UserCaller } from 'dmg-core';
import type { ApiApp } from 'dmg-core/app';
import type { ServerContext } from 'dmg-ui/server';

export type TelegramGuestsSpec = {
  readonly api: Pick<ApiApp<Identified>, 'dispatch'>;
  readonly callers: Pick<OpenSchoolCallerResolver, 'resolve' | 'recognize'>;
  /** Бот регистрирует гостей от имени админа: политика UC не ослабляется. */
  readonly botAdminUuid: string;
  readonly channel: string;
  readonly logger: ServerContext['logger'];
  /** id бота проекта: личный `my_chat_member` читается только про него. */
  readonly bot: number;
};

/** Вызывающий — известный человек. */
export type KnownPerson = UserCaller<OpenSchoolSubject>;

/** Отправитель из сырого апдейта: только поля, нужные регистрации и сверке. */
export type GuestSender = {
  readonly id: number;
  readonly firstName?: string;
  readonly username?: string;
};

/** Признак личного канала, который выставляет обращение. */
export type DirectChannelTarget = 'open' | 'blocked';

/** Личное обращение человека: кто, какой признак канала и можно ли регистрировать. */
export type PrivateContact = {
  readonly sender: GuestSender;
  readonly directChannel: DirectChannelTarget;
  /** Регистрирует только сообщение или нажатие: личный `my_chat_member` — нет. */
  readonly registers: boolean;
};
