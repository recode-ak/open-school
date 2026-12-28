import {
  GetReviewOccasionsUcDef,
  ListReviewsAboutUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  type OccasionStream,
  PageWindow,
  People,
  ReviewCardOf,
  Silence,
  type SilentStream,
  Visible,
} from '@o-scl/fe-app';
import { ProfileReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { ProfileSubject } from '../profile-subject.types';

type Screen = typeof ProfileReviewsScreenDef;
type Data = DataOf<Screen>;

/**
 * Код экрана «Отзывы»: отзывы о человеке `userId` по потоку `streamId` и роли
 * `role` — всегда `listReviewsAbout`, для любого читателя; список новые сверху,
 * как его отдаёт домен. Показан один отзыв: номер больше последнего —
 * последний. Повод, поток и имена читаются только для показанного отзыва;
 * поток (`getStream`) декоративен (промолчал сервис — карточка говорит, что
 * поток не получен), остальные чтения — отказ экрана. Листание —
 * на тот же экран с теми же `userId`, `streamId`, `role`.
 *
 * @see ./profile-reviews.scode.test.ts
 */
export class ProfileReviewsScreenCode extends ScreenCode<
  Screen,
  ProfileSubject
> {
  override readonly actions: Partial<ActionSteps<Screen, ProfileSubject>> = {
    prev: {
      done: ({ params, data }) =>
        ProfileReviewsScreenDef.at({ ...params, page: data.index - 1 }),
    },
    next: {
      done: ({ params, data }) =>
        ProfileReviewsScreenDef.at({ ...params, page: data.index + 1 }),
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
    params,
    read,
  }: LoadContext<Screen, ProfileSubject>): Promise<Result<Data, DomainError>> {
    const listed = await read(ListReviewsAboutUcDef, {
      userId: params.userId,
      scopeId: params.streamId,
      role: params.role,
    });
    if (!listed.ok) return listed;

    const { reviews } = listed.value;
    // Номер больше последнего — последний отзыв; `index` — фактический.
    const {
      rows: [review],
      page: index,
    } = PageWindow.of(reviews, params.page, 1);
    if (review === undefined) {
      return ok({ index: 0, total: 0 });
    }

    const [occasions, stream] = await Promise.all([
      read(GetReviewOccasionsUcDef, { campaignIds: [review.campaignId] }),
      read(GetStreamUcDef, { streamId: review.scopeId }),
    ]);
    if (!occasions.ok) return occasions;
    const card = new ReviewCardOf(
      { recipientId: params.userId, review },
      occasions.value.occasions[0],
    );
    const people = await People.read(read, card.people);
    if (!people.ok) return people;

    return ok({
      review: card.build(
        people.value,
        [],
        ProfileReviewsScreenCode.streamOf(stream),
      ),
      index,
      total: reviews.length,
    });
  }

  /** Поток повода; промолчал сервис — так и сказать, прочий отказ — потока нет. */
  private static streamOf(
    stream: Result<OccasionStream, DomainError>,
  ): OccasionStream | SilentStream | undefined {
    if (!stream.ok) {
      return Silence.is(stream.error) ? { silent: true } : undefined;
    }
    const { title, startDate } = stream.value;
    return { title, startDate };
  }
}
