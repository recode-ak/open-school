import type { Timestamp } from 'dmg-core';
import { REVIEW_ROUND_OCCASIONS } from './review-round.const';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Что о круге нужно знать, чтобы узнать свой. */
type Round = {
  readonly occasion: { readonly kind: string };
  readonly openedAt: Timestamp;
};

/**
 * Круги, о которых школа говорит и которые закрывает сама: повод — судьба
 * студента, открыт не раньше мига переноса. Перенесённые из прежних окон живут как
 * есть: люди о них уже знают.
 *
 * @see ./own-rounds.test.ts
 */
export class OwnRounds {
  /** `movedAt` — миг переноса; нет — перенесённых кругов ещё не бывает. */
  constructor(private readonly movedAt: Timestamp | undefined) {}

  has({ occasion, openedAt }: Round): boolean {
    const isReview = Object.values(REVIEW_ROUND_OCCASIONS).some(
      ({ kind }) => kind === occasion.kind,
    );
    return isReview && openedAt >= (this.movedAt ?? openedAt);
  }

  /** С какого мига искать закрытые, о которых ещё не сказано: неделя, но не раньше переноса. */
  closedSince(at: Timestamp): Timestamp {
    return Math.max(at - WEEK_MS, this.movedAt ?? 0);
  }

  /** Свой круг об ушедшем: вернулся — круг закрывают. */
  isLeft(round: Round): boolean {
    const { kind } = REVIEW_ROUND_OCCASIONS.left;
    return round.occasion.kind === kind && this.has(round);
  }
}
