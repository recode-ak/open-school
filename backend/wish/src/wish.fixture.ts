import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { testUuid } from 'dmg-core/testing';
import type { WishDeps } from './wish.module';

export const SCHOOL = testUuid('school');

type Given = Pick<WishDeps, 'app' | 'facades' | 'wishes'> & Partial<WishDeps>;

/** Зависимости модуля: тест называет только то, о чём он. */
export const wishDeps = (given: Given): WishDeps => ({
  ...{ taskTurns: new TaskTurnsFake(), schoolPolisId: SCHOOL },
  roundIdsOf: ({ n }) => ({
    roundId: testUuid(`round:${n}`),
    askedId: testUuid(`asked:${n}`),
  }),
  isMovedRound: () => false,
  ...given,
});
