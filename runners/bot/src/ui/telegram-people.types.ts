import type { OpenSchoolCallerResolver } from '@o-scl/assembly';
import type { Identified } from 'dmg-core';
import type { ApiApp } from 'dmg-core/app';

export type TelegramPeopleSpec = {
  /** Номер человека — операция `user`: в субъекте Telegram нет. */
  readonly api: Pick<ApiApp<Identified>, 'dispatch'>;
  readonly callers: Pick<OpenSchoolCallerResolver, 'resolveByTelegramId'>;
  readonly channel: string;
};
