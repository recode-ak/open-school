import {
  GetMyAnswerUcDef,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type DomainError, ok, type Result } from 'dmg-core';
import { ReviewAnswer } from './review-answer';
import type { Recipient } from './review-answer.types';
import type {
  SentReviewAt,
  SentReviewRead,
  SentReviewRefusal,
} from './sent-review.types';

/**
 * Свой отправленный отзыв об одном человеке: им занимаются правка и снятие. Окно без
 * «Готово» и чужое окно — не отказ, а состояние экрана.
 *
 * @see ./review-take-back.scode.test.ts
 */
export class SentReview {
  private constructor(
    readonly answer: ReviewAnswer,
    readonly recipient: Recipient,
  ) {}

  /**
   * Свой ответ, а в закрытом круге — и круг: только он отличает снятый отзыв от
   * ненаписанного. Окна нет — `undefined`.
   */
  static async answerOf(
    read: SentReviewRead,
    askedId: string,
  ): Promise<Result<ReviewAnswer | undefined, DomainError>> {
    const mine = await read(GetMyAnswerUcDef, { askedId });
    if (!mine.ok) {
      return ReviewAnswer.isAbsent(mine.error) ? ok(undefined) : mine;
    }
    const answer = ReviewAnswer.of(mine.value);
    if (answer?.status !== 'opened') return ok(answer);
    const { roundId } = mine.value.round;
    const round = await read(GetRoundUcDef, { roundId });
    return round.ok ? ok(ReviewAnswer.of(mine.value, round.value)) : round;
  }

  static async read(
    read: SentReviewRead,
    { campaignId, recipientId }: SentReviewAt,
  ): Promise<Result<SentReview | SentReviewRefusal, DomainError>> {
    const found = await SentReview.answerOf(read, campaignId);
    if (!found.ok) return found;
    const answer = found.value;
    const recipient = answer?.recipients.find(
      ({ personId }) => personId === recipientId,
    );
    if (!answer || !recipient) return ok('missing');
    return ok(
      answer.isSent ? new SentReview(answer, recipient) : ('notSent' as const),
    );
  }
}
