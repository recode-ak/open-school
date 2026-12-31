import {
  OwnRounds,
  ReviewRoundRefs,
  type ReviewRoundRole,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import type { InputOf, OutputOf } from 'dmg-core';
import * as v from 'valibot';
import type {
  ReviewRoundsRead,
  ReviewsPresence,
} from './review-card-rounds.types';

type Round = OutputOf<typeof ListRoundsUcDef>['items'][number];
type Where = Pick<
  InputOf<typeof ListRoundsUcDef>,
  'polisIds' | 'askedPersonId' | 'open'
>;

/** Самая длинная страница polis: обычно хватает одной. */
const PAGE = 50;

/**
 * Круги отзывов школы для экранов, где самих отзывов нет: есть ли что читать у
 * потока и открыт ли круг, где человек пишет. Анкеты курса — тоже круги школы:
 * круг отзывов узнаёт `OwnRounds.isReview`. Чтение отказало — признак
 * `reviewsSilent`: экран открыт и говорит, что отзывы не получены.
 *
 * @see ./review-card-rounds.test.ts
 */
export class ReviewCardRounds {
  constructor(private readonly read: ReviewRoundsRead) {}

  /** Сказано ли что-то о ком-то в закрытых кругах потока. */
  toldIn(polisId: string): Promise<ReviewsPresence> {
    return this.some({ polisIds: [polisId], open: false }, ({ about = [] }) =>
      about.some(({ answered }) => answered > 0),
    );
  }

  /** Открыт ли круг, где человек пишет в этой роли. */
  openFor(personId: string, role: ReviewRoundRole): Promise<ReviewsPresence> {
    return this.some({ askedPersonId: personId, open: true }, ({ refs }) => {
      const study = v.safeParse(ReviewRoundRefs, refs);
      if (!study.success) return false;
      const { mentorId, subjectId } = study.output;
      return personId === (role === 'mentor' ? mentorId : subjectId);
    });
  }

  /** Идёт по страницам, пока круг не найден: страница бывает короче `limit`. */
  private async some(
    where: Where,
    fits: (round: Round) => boolean,
  ): Promise<ReviewsPresence> {
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const page: Awaited<ReturnType<typeof this.page>> = await this.page(
        where,
        offset,
      );
      if (!page.ok) return { hasReviews: false, reviewsSilent: true };
      const isFound = page.value.items.some(
        (round) => OwnRounds.isReview(round) && fits(round),
      );
      if (isFound) return { hasReviews: true };
      offset = page.value.next;
    }
    return { hasReviews: false };
  }

  private page(where: Where, offset: number) {
    return this.read(ListRoundsUcDef, {
      ...{ app: SCHOOL_APP, ...where },
      ...{ offset, limit: PAGE },
    });
  }
}
