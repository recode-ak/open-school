import {
  REVIEW_WHOLE_ON_CARD,
  ReviewOwnWordScreenDef,
  ReviewWordsScreenDef,
  WholeReviewScreenDef,
} from '@o-scl/ui';
import type { ReviewCardData } from './review-card-moves.types';
import { Visible } from './visible';

/**
 * Ходы с карточки отзыва — одни у всех экранов чтения: к отзыву целиком, к своему
 * слову и к вводу, где отзыв редактируют. Своё слово пишет только тот, о ком
 * отзыв, редактирует — только автор: закрытого окна в «Моих отзывах» уже нет, и
 * другой двери к нему у автора не остаётся.
 *
 * @see ./review-card-moves.test.ts
 */
export class ReviewCardMoves {
  static readonly actions = {
    whole: {
      done: ({ data }: ReviewCardData) =>
        WholeReviewScreenDef.at({
          ...ReviewCardMoves.addressOf(data),
          page: 0,
        }),
    },
    myReview: {
      done: ({ data }: ReviewCardData) => {
        const { askedId, personId } = ReviewCardMoves.addressOf(data);
        return ReviewWordsScreenDef.at({
          ...{ campaignId: askedId, recipientId: personId },
        });
      },
    },
    ownWord: {
      done: ({ data }: ReviewCardData) => {
        const { roundId } = ReviewCardMoves.addressOf(data);
        return ReviewOwnWordScreenDef.at({ roundId });
      },
    },
  } as const;

  /** Отзыв или своё слово могли не влезть на карточку: лишний ход прячет вид. */
  static readonly availability = {
    whole: ({ data: { review } }: ReviewCardData) =>
      Visible.when(
        !!review &&
          (!!review.ownWord || review.text.length > REVIEW_WHOLE_ON_CARD),
      ),
    myReview: ({ data: { review } }: ReviewCardData) =>
      Visible.when(!!review?.isMine),
    ownWord: ({ data: { review } }: ReviewCardData) =>
      Visible.when(!!review?.isAboutMe),
  } as const;

  private constructor() {}

  private static addressOf({ review }: ReviewCardData['data']) {
    // Ход виден только с карточки: без неё нажать нечего.
    if (!review) throw new Error('ход с карточки, которой нет');
    return review.address;
  }
}
