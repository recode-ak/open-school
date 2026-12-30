import type { Timestamp } from 'dmg-core';
import { REVIEW_ROUND_OCCASIONS } from './review-round.const';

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

  /** Круг отзывов, свой или перенесённый: анкета желания — не он. */
  static isReview({ occasion }: Pick<Round, 'occasion'>): boolean {
    return Object.values(REVIEW_ROUND_OCCASIONS).some(
      ({ kind }) => kind === occasion.kind,
    );
  }

  has(round: Round): boolean {
    const { openedAt } = round;
    return OwnRounds.isReview(round) && openedAt >= (this.movedAt ?? openedAt);
  }

  /** Свой круг об ушедшем: вернулся — круг закрывают. */
  isLeft(round: Round): boolean {
    const { kind } = REVIEW_ROUND_OCCASIONS.left;
    return round.occasion.kind === kind && this.has(round);
  }
}
