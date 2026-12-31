import type { Timestamp } from 'dmg-core';
import { REVIEW_ROUND_OCCASIONS } from './review-round.const';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Что о круге нужно знать, чтобы узнать свой. */
type Round = {
  readonly occasion: { readonly kind: string };
  /** Ответы не для всех. */
  readonly personal?: true | undefined;
  readonly openedAt: Timestamp;
  /** Перенесён из прежних окон; в списке кругов polis этого не говорит. */
  readonly imported?: boolean | undefined;
};

/**
 * Круги, о которых школа говорит и которые закрывает сама: повод — судьба
 * студента, не перенесён. Перенесённые из прежних окон живут как есть: люди о них
 * уже знают. Перенесённый узнаётся дважды — по `imported` и по мигу открытия:
 * ошибка здесь — сообщения всем, кого когда-либо спрашивали.
 *
 * @see ./own-rounds.test.ts
 */
export class OwnRounds {
  /** `movedAt` — миг переноса; нет — перенесённых кругов ещё не бывает. */
  constructor(private readonly movedAt: Timestamp | undefined) {}

  /**
   * Круг отзывов, свой или перенесённый: анкета желания — не он, и персональный не
   * он, каким бы ни был повод. Правило одно на ленты, счётчики, экран отзыва,
   * ответ агенту и сообщения (D-OS-32).
   */
  static isReview({
    occasion,
    personal,
  }: Pick<Round, 'occasion' | 'personal'>): boolean {
    if (personal) return false;
    return Object.values(REVIEW_ROUND_OCCASIONS).some(
      ({ kind }) => kind === occasion.kind,
    );
  }

  has(round: Round): boolean {
    const { openedAt, imported } = round;
    if (!OwnRounds.isReview(round) || imported === true) return false;
    return openedAt >= (this.movedAt ?? openedAt);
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
