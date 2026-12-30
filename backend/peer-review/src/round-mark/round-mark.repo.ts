import type { RoundMarkAr } from '@o-scl/domain/peer-review';
import type { Repository } from 'dmg-core/app';

/** Порт отметок о кругах: принимает и возвращает Ar (API-03). */
export type RoundMarkRepo = Repository<RoundMarkAr> & {
  /** Отметка о круге: её id — id круга. */
  findById(roundId: string): Promise<RoundMarkAr | undefined>;
  /** Отметки кругов, о которых ещё не сказано. */
  findUntold(): Promise<RoundMarkAr[]>;
  /** Отметки, в которых что-то ждёт утра. */
  findWaiting(): Promise<RoundMarkAr[]>;
};
