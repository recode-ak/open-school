import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  People,
  ReviewCardFeed,
  ReviewCardOfAnswer,
  type ReviewsAbout,
  Visible,
} from '@o-scl/fe-app';
import { ProfileReviewsPolisScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { ProfileSubject } from '../profile-subject.types';

type Screen = typeof ProfileReviewsPolisScreenDef;
type Role = 'mentor' | 'student';

/** Кем человек приходится авторам: о студенте пишут и ментор, и соученики. */
const AS_OF_ROLE: Readonly<Record<Role, ReviewsAbout['asCodes']>> = {
  mentor: ['mentor'],
  student: ['student', 'classmate'],
};

/**
 * Код экрана «Отзывы» на кругах polis: поток даёт полис, polis — одну карточку о
 * человеке в роли адреса, имена читаются по ней. Поток больше не украшение: без
 * его полиса отзывы не отобрать, поэтому его отказ — отказ экрана, как и молчание
 * polis. Листание — тот же человек, поток и роль.
 *
 * @see ./profile-reviews-polis.scode.test.ts
 */
export class ProfileReviewsPolisScreenCode extends ScreenCode<
  Screen,
  ProfileSubject
> {
  override readonly actions: Partial<ActionSteps<Screen, ProfileSubject>> = {
    prev: {
      done: ({ params, data }) =>
        ProfileReviewsPolisScreenDef.at({ ...params, page: data.index - 1 }),
    },
    next: {
      done: ({ params, data }) =>
        ProfileReviewsPolisScreenDef.at({ ...params, page: data.index + 1 }),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, ProfileSubject>
  > = {
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
    next: ({ data }) =>
      Visible.when(PageWindow.hasNext(data.index, data.total)),
  };

  override async load({
    params: { userId, streamId, role, page },
    read,
  }: LoadContext<Screen, ProfileSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;

    const shown = await new ReviewCardFeed(read, {
      personIds: [userId],
      polisIds: [stream.value.polisId],
      asCodes: AS_OF_ROLE[role],
    }).at(page);
    if (!shown.ok) return shown;
    const { answer, index, total } = shown.value;
    if (answer === undefined) return ok({ index, total });

    const card = new ReviewCardOfAnswer(answer);
    const people = await People.read(read, card.people);
    if (!people.ok) return people;
    return ok({
      review: card.build(people.value, stream.value),
      ...{ index, total },
    });
  }
}
