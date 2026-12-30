import {
  GetStreamMembersUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  People,
  ReviewCardFeed,
  ReviewCardOfAnswer,
  Visible,
} from '@o-scl/fe-app';
import { ScopeReviewsPolisScreenDef, StreamCardScreenDef } from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof ScopeReviewsPolisScreenDef;

/**
 * Код отзывов потока на кругах polis: состав потока говорит, о ком и в каком
 * полисе искать, polis отдаёт одну карточку, имена читаются по ней. Состав нужен
 * всегда, поэтому статус соученика не стоит чтения. Отказ любого чтения — отказ
 * экрана: молчание polis не выглядит как «отзывов нет». `reviewId` прежней ссылки
 * не ищется: карточка — по номеру.
 *
 * @see ./scope-reviews-polis.scode.test.ts
 */
export class ScopeReviewsPolisScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params: { streamId }, data }) =>
        ScopeReviewsPolisScreenDef.at({ streamId, page: data.index - 1 }),
    },
    next: {
      done: ({ params: { streamId }, data }) =>
        ScopeReviewsPolisScreenDef.at({ streamId, page: data.index + 1 }),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
    next: ({ data }) =>
      Visible.when(PageWindow.hasNext(data.index, data.total)),
  };

  override async load({
    params: { streamId, page },
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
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

    const card = new ReviewCardOfAnswer(answer);
    const people = await People.read(read, card.people);
    if (!people.ok) return people;
    return ok({
      review: card.build(people.value, stream, stream.students),
      ...{ index, total },
    });
  }
}
