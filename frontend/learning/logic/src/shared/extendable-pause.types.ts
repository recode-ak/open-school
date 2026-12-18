import type { PauseState } from '@o-scl/domain/stream/contract';

/**
 * Продлеваемая пауза: последний день и конец по сроку (`seenUntil` решения);
 * `ended` — только у кончившейся сегодня: занятием или сроком.
 */
export type ExtendablePauseView = {
  readonly lastDay: string;
  readonly until: NonNullable<PauseState['last']>['until'];
  readonly ended?: 'study' | 'term';
};
