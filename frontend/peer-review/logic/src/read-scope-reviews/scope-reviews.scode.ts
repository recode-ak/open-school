import {
  GetStreamMembersUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  People,
  ReviewCardFeed,
  ReviewCardMoves,
  ReviewCardOfAnswer,
  Visible,
} from '@o-scl/fe-app';
import { ScopeReviewsScreenDef, StreamCardScreenDef } from '@o-scl/ui';
import {
  type DomainError,
  err,
  type Identified,
  ok,
  type Result,
} from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof ScopeReviewsScreenDef;

/**
 * Код отзывов потока на кругах polis: состав потока говорит, о ком и в каком
 * полисе искать, polis отдаёт одну карточку, имена читаются по ней. Состав нужен
 * всегда, поэтому статус соученика не стоит чтения. Отказ любого чтения — отказ
 * экрана: молчание polis не выглядит как «отзывов нет». `reviewId` прежней ссылки
 * не ищется: карточка — по номеру.
 *
 * @see ./scope-reviews.scode.test.ts
 */
export class ScopeReviewsScreenCode extends ScreenCode<Screen, Identified> {
  override readonly actions: Partial<ActionSteps<Screen, Identified>> = {
    ...ReviewCardMoves.actions,
    prev: {
      done: ({ params: { streamId }, data }) =>
        ScopeReviewsScreenDef.at({ streamId, page: data.index - 1 }),
    },
    next: {
      done: ({ params: { streamId }, data }) =>
        ScopeReviewsScreenDef.at({ streamId, page: data.index + 1 }),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen, Identified>> =
    {
      ...ReviewCardMoves.availability,
      prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
      next: ({ data }) =>
        Visible.when(PageWindow.hasNext(data.index, data.total)),
    };

  override async load({
    params: { streamId, page },
    read,
    context,
  }: LoadContext<Screen, Identified>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const members = await read(GetStreamMembersUcDef, { streamId });
    if (!members.ok) return members;
    const stream = members.value;
    if (stream === undefined) {
      return err(StreamErrors.NOT_FOUND.make({ streamId }));
    }

    const shown = await new ReviewCardFeed(read, {
      personIds: [
        stream.mentorId,
        ...stream.students.map(({ userId }) => userId),
      ],
      polisIds: [stream.polisId],
      asCodes: ['mentor', 'student', 'classmate'],
    }).at(page);
    if (!shown.ok) return shown;
    const { answer, index, total } = shown.value;
    if (answer === undefined) return ok({ index, total });

    const card = new ReviewCardOfAnswer(answer, context.subject?.uuid);
    const people = await People.read(read, card.people);
    if (!people.ok) return people;
    return ok({
      review: card.build(people.value, stream, stream.students),
      ...{ index, total },
    });
  }
}
