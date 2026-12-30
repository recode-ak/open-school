import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import type { WishDeps } from './wish.module';

type Given = Pick<WishDeps, 'app' | 'facades' | 'wishes'> & Partial<WishDeps>;

/** Зависимости модуля: тест называет только то, о чём он. */
export const wishDeps = (given: Given): WishDeps => ({
  ...{ taskTurns: new TaskTurnsFake(), roundsMovedAt: () => undefined },
  ...given,
});
