import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  People,
  ReviewCardFeed,
  ReviewCardMoves,
  ReviewCardOfAnswer,
  ReviewCardStreams,
  Visible,
} from '@o-scl/fe-app';
import { SchoolReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, type Identified, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { SchoolFacts } from '../school-facts.types';

type Screen = typeof SchoolReviewsScreenDef;

/**
 * Код отзывов о школе на кругах polis: потоки школы дают менторов и полисы, polis —
 * одну карточку о менторе, имена читаются по ней. Потоков больше, чем polis
 * принимает за раз, — последние, и экран об этом говорит. Отказ любого чтения —
 * отказ экрана.
 *
 * @see ./school-reviews.scode.test.ts
 */
export class SchoolReviewsScreenCode extends ScreenCode<Screen, Identified> {
  override readonly actions: Partial<ActionSteps<Screen, Identified>> = {
    ...ReviewCardMoves.actions,
    prev: {
      done: ({ data }) => SchoolReviewsScreenDef.at({ page: data.index - 1 }),
    },
    next: {
      done: ({ data }) => SchoolReviewsScreenDef.at({ page: data.index + 1 }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen, Identified>> =
    {
      ...ReviewCardMoves.availability,
      prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
      next: ({ data }) =>
        Visible.when(PageWindow.hasNext(data.index, data.total)),
    };

  constructor(private readonly facts: SchoolFacts) {
    super();
  }

  override async load({
    params,
    read,
    context,
  }: LoadContext<Screen, Identified>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const all = await read(ListStreamsUcDef, { schoolId: this.facts.id });
    if (!all.ok) return all;
    const { streams, onlyLatest } = ReviewCardStreams.latest(all.value);

    const shown = await new ReviewCardFeed(read, {
      personIds: [...new Set(streams.map(({ mentorId }) => mentorId))],
      polisIds: streams.map(({ polisId }) => polisId),
      asCodes: ['mentor'],
    }).at(params.page);
    if (!shown.ok) return shown;
    const { answer, index, total } = shown.value;
    const place = {
      ...{ index, total },
      ...(onlyLatest === undefined ? {} : { onlyLatest }),
    };
    if (answer === undefined) return ok(place);

    const card = new ReviewCardOfAnswer(answer, context.subject?.uuid);
    const people = await People.read(read, card.people);
    if (!people.ok) return people;
    const stream = streams.find(({ polisId }) => polisId === answer.polisId);
    return ok({ review: card.build(people.value, stream), ...place });
  }
}
