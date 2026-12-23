import {
  GetReviewOccasionsUcDef,
  ListScopeReviewsUcDef,
} from '@o-scl/domain/peer-review/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { PageWindow, People, ReviewCardOf, ReviewFeed } from '@o-scl/fe-app';
import { SchoolReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { SchoolFacts } from '../school-facts.types';

type Reviews = typeof SchoolReviewsScreenDef;
type ReviewsData = DataOf<Reviews>;

/** Отзывов нет: карточки нет, номер — первый. */
const EMPTY: ReviewsData = { index: 0, total: 0 };

/**
 * Код отзывов о школе: на каждой странице — потоки школы, отзывы
 * студентов о менторах в них, повод и имена людей показанной карточки
 * (общая сборка `ReviewCardOf` и лента `ReviewFeed` — `fe-app`; листание —
 * `PageWindow` по одной карточке). Шапка повода — поток, ментор и срок учёбы:
 * со старта потока до итога автора.
 * Отказ любого чтения — отказ экрана (своих `catches` нет).
 */
export class SchoolReviewsScreenCode extends ScreenCode<Reviews> {
  override readonly actions: Partial<ActionSteps<Reviews>> = {
    prev: {
      done: ({ data }) => SchoolReviewsScreenDef.at({ page: data.index - 1 }),
    },
    next: {
      done: ({ data }) => SchoolReviewsScreenDef.at({ page: data.index + 1 }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Reviews>> = {
    prev: ({ data }) =>
      data.index > 0 ? Availability.yes() : Availability.hidden(),
    next: ({ data }) =>
      data.index < data.total - 1 ? Availability.yes() : Availability.hidden(),
  };

  constructor(private readonly facts: SchoolFacts) {
    super();
  }

  override async load({
    params,
    read,
  }: LoadContext<Reviews>): Promise<Result<ReviewsData, DomainError>> {
    const streams = await read(ListStreamsUcDef, { schoolId: this.facts.id });
    if (!streams.ok) return streams;
    if (streams.value.length === 0) return ok(EMPTY);

    const listed = await read(ListScopeReviewsUcDef, {
      scopeIds: streams.value.map((stream) => stream.uuid),
      filter: { direction: 'student_mentor' },
    });
    if (!listed.ok) return listed;
    const all = ReviewFeed.newestFirst(listed.value.recipients).items;
    // Номер больше последней — последняя карточка; `index` — фактический.
    const {
      rows: [shown],
      page: index,
    } = PageWindow.of(all, params.page, 1);
    if (shown === undefined) return ok(EMPTY);

    const occasions = await read(GetReviewOccasionsUcDef, {
      campaignIds: [shown.review.campaignId],
    });
    if (!occasions.ok) return occasions;
    const card = new ReviewCardOf(shown, occasions.value.occasions[0]);
    const people = await People.read(read, card.people);
    if (!people.ok) return people;
    const stream = streams.value.find((s) => s.uuid === shown.review.scopeId);
    return ok({
      review: card.build(people.value, [], stream),
      index,
      total: all.length,
    });
  }
}
