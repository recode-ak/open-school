import {
  GetReviewOccasionsUcDef,
  ListScopeReviewsUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  GetStreamMembersUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import {
  People,
  ReviewCardOf,
  ReviewFeed,
  type StreamMember,
} from '@o-scl/fe-app';
import { ScopeReviewsScreenDef, StreamCardScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof ScopeReviewsScreenDef;

/**
 * Код отзывов потока: по одной карточке, новые сверху; `reviewId` адреса
 * открывает карточку своего отзыва. Повод, состав потока (только для
 * адресата-одногруппника) и имена читаются по показанному отзыву; поток
 * адреса — шапка повода. Листание —
 * свой адрес от фактического номера, возврат — переход `toStream` в карточку
 * потока.
 */
export class ScopeReviewsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params, data }) =>
        ScopeReviewsScreenDef.at({
          streamId: params.streamId,
          page: data.index - 1,
        }),
    },
    next: {
      done: ({ params, data }) =>
        ScopeReviewsScreenDef.at({
          streamId: params.streamId,
          page: data.index + 1,
        }),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    prev: ({ data }) =>
      data.index > 0 ? Availability.yes() : Availability.hidden(),
    next: ({ data }) =>
      data.index < data.total - 1 ? Availability.yes() : Availability.hidden(),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const listed = await read(ListScopeReviewsUcDef, {
      scopeIds: [params.streamId],
    });
    if (!listed.ok) return listed;

    const feed = ReviewFeed.newestFirst(listed.value.recipients);
    const total = feed.items.length;
    const index = feed.indexOf(params.page, params.reviewId);
    const shown = feed.items[index];
    if (shown === undefined) return ok({ index: 0, total });

    const occasions = await read(GetReviewOccasionsUcDef, {
      campaignIds: [shown.review.campaignId],
    });
    if (!occasions.ok) return occasions;
    const card = new ReviewCardOf(shown, occasions.value.occasions[0]);

    let members: readonly StreamMember[] = [];
    if (card.needsMembers) {
      const roster = await read(GetStreamMembersUcDef, {
        streamId: params.streamId,
      });
      if (!roster.ok) return roster;
      members = roster.value?.students ?? [];
    }

    const people = await People.read(read, card.people);
    if (!people.ok) return people;

    return ok({
      review: card.build(people.value, members, stream.value),
      index,
      total,
    });
  }
}
