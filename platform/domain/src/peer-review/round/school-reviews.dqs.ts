import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';
import * as v from 'valibot';
import { ReviewRoundRefs } from './review-round-refs';
import { ReviewSaid } from './review-said';
import {
  ReviewAsSchema,
  type SchoolReview,
  type SchoolReviews,
} from './school-review.types';

type Page = OutputOf<typeof ListPersonAnswersUcDef>;

/**
 * DQS: сказанное о людях из polis → отзывы школы. Только читает. Чужая метка или
 * `refs` без потока — круг собран не `ReviewRound`, и это сбой, а не «отзывов нет».
 *
 * @see ./school-reviews.dqs.test.ts
 */
export class SchoolReviewsDqs {
  /** `titles` — названия потоков, в полисах которых искали. */
  constructor(private readonly titles: ReadonlyMap<string, string>) {}

  /** `skipped` — сколько потоков или людей в запрос не вошло. */
  page({ items, total, next }: Page, skipped: number): SchoolReviews {
    return {
      ...{
        reviews: items.flatMap((said) => this.review(said)),
        total,
        skipped,
      },
      ...(next !== undefined && { next }),
    };
  }

  /** Снятый мимо школы отзыв для неё не существует — на странице его нет. */
  private review(answer: Page['items'][number]): SchoolReview[] {
    const review = ReviewSaid.of(answer);
    if (!review) return [];
    const { personId, author, asked, answered } = answer;
    const refs = v.parse(ReviewRoundRefs, answer.refs);
    const { streamId, subjectId, subjectOutcome } = refs;
    return [
      {
        ...{ streamId, streamTitle: this.titles.get(streamId) ?? '' },
        ...{ occasion: answer.occasion.label, subjectId, subjectOutcome },
        ...{ personId, as: v.parse(ReviewAsSchema, answer.as?.code) },
        ...(author.personId !== undefined && { authorId: author.personId }),
        ...{ text: review.text, writtenAt: review.writtenAt, asked, answered },
      },
    ];
  }
}
