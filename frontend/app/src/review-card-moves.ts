import {
  REVIEW_WHOLE_ON_CARD,
  ReviewHistoryScreenDef,
  ReviewOwnWordScreenDef,
  ReviewRoundScreenDef,
} from '@o-scl/ui';
import type { ReviewCardData } from './review-card-moves.types';
import { Visible } from './visible';

/**
 * Ходы с карточки отзыва — одни у всех экранов чтения: к прежнему тексту, к своему
 * слову и к окну, где отзыв исправляют. Своё слово дописывает только тот, о ком
 * отзыв, исправляет — только автор: закрытого окна в «Моих отзывах» уже нет, и
 * другой двери к нему у автора не остаётся.
 *
 * @see ./review-card-moves.test.ts
 */
export class ReviewCardMoves {
  static readonly actions = {
    history: {
      done: ({ data }: ReviewCardData) =>
        ReviewHistoryScreenDef.at({
          ...ReviewCardMoves.addressOf(data),
          page: 0,
        }),
    },
    myReview: {
      done: ({ data }: ReviewCardData) => {
        const { askedId: campaignId } = ReviewCardMoves.addressOf(data);
        return ReviewRoundScreenDef.at({ campaignId });
      },
    },
    ownWord: {
      done: ({ data }: ReviewCardData) => {
        const { roundId } = ReviewCardMoves.addressOf(data);
        return ReviewOwnWordScreenDef.at({ roundId });
      },
    },
  } as const;

  /** Прежнего нет, но отзыв или своё слово могли не влезть: лишний ход прячет вид. */
  static readonly availability = {
    history: ({ data: { review } }: ReviewCardData) =>
      Visible.when(
        !!review &&
          (review.hasPast ||
            !!review.ownWord?.text ||
            (review.text ?? '').length > REVIEW_WHOLE_ON_CARD),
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
