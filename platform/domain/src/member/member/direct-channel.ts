import type { MemberDirectChannel } from './member.state';

/**
 * Личка бота по признаку записи участника. Отдельно от `MemberAr`, потому что
 * спрашивают и те, у кого есть только признак: субъект вызова (по
 * `MemberView`) и рассылка старого бота. Нет признака или записи — неизвестно.
 */
export class DirectChannel {
  constructor(private readonly known: MemberDirectChannel | undefined) {}

  /** Писать нельзя: только `blocked`; неизвестно — писать можно. */
  isClosed(): boolean {
    return this.known === 'blocked';
  }
}
