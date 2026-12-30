import {
  type CampaignAuthorRole,
  REVIEW_ROUND_OCCASIONS,
  ReviewRoundRefs,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import * as v from 'valibot';
import type { AnyRound, RoundCard } from './review-answer.types';

const KINDS: readonly string[] = Object.values(REVIEW_ROUND_OCCASIONS).map(
  ({ kind }) => kind,
);

/**
 * Круг polis как окно отзывов: о чьей учёбе и до какого часа. Анкета курса и
 * круг чужого приложения — не окно.
 *
 * @see ./review-answer.test.ts
 */
export class ReviewRoundFacts {
  private constructor(
    readonly refs: v.InferOutput<typeof ReviewRoundRefs>,
    /** Когда окно закроется, а у закрытого — закрылось. */
    readonly closesAt: number,
  ) {}

  static of(round: AnyRound): ReviewRoundFacts | undefined {
    if (round.app !== SCHOOL_APP || !KINDS.includes(round.occasion.kind)) {
      return undefined;
    }
    const closesAt = round.closed?.at ?? round.expiresAt;
    // Срок и `refs` кладёт школа: нет их — сбой сборки круга, а не «нет окна».
    if (closesAt === undefined) throw new Error('у круга отзывов нет срока');
    return new ReviewRoundFacts(v.parse(ReviewRoundRefs, round.refs), closesAt);
  }

  /** Поля окна для карточки и экрана. */
  cardFor(myRole: CampaignAuthorRole): RoundCard {
    const { subjectOutcome, leftBy } = this.refs;
    return {
      ...{ context: 'stream_fate', myRole, subjectOutcome },
      ...(leftBy && { leftBy }),
      closesAt: this.closesAt,
    };
  }
}
