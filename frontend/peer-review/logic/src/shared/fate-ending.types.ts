import type { MyCampaignCard } from '@o-scl/domain/peer-review/contract';

/** Снимок окна: чем кончилась учёба — итог модуля или кто закончил. */
export type FateSnapshot = Partial<
  Pick<MyCampaignCard, 'moduleOutcome' | 'leftBy'>
>;

/** Признак окончания учёбы: итог модуля (окно «завершил») или кто закончил (окно «ушёл»). */
export type FateKind =
  | NonNullable<FateSnapshot['moduleOutcome']>
  | NonNullable<FateSnapshot['leftBy']>;
