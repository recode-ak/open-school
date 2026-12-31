import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';
import * as v from 'valibot';
import { REVIEW_QUESTION_CODE } from './review-round.const';
import { ReviewRoundRefs } from './review-round-refs';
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
      ...{ reviews: items.map((said) => this.review(said)), total, skipped },
      ...(next !== undefined && { next }),
    };
  }

  private review(answer: Page['items'][number]): SchoolReview {
    const { personId, author, asked, answered } = answer;
    const refs = v.parse(ReviewRoundRefs, answer.refs);
    const { streamId, subjectId, subjectOutcome } = refs;
    const text = answer.said.find(
      ({ question }) => question === REVIEW_QUESTION_CODE,
    )?.words;
    return {
      ...{ streamId, streamTitle: this.titles.get(streamId) ?? '' },
      ...{ occasion: answer.occasion.label, subjectId, subjectOutcome },
      ...{ personId, as: v.parse(ReviewAsSchema, answer.as?.code) },
      ...(author.personId !== undefined && { authorId: author.personId }),
      ...(text !== undefined && { text }),
      ...{ writtenAt: answer.finishedAt, asked, answered },
    };
  }
}
