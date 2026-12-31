import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { People } from '@o-scl/fe-app';
import { ReviewHistoryScreenDef, ScopeReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewPast } from '../shared/review-past';

type Screen = typeof ReviewHistoryScreenDef;

const EMPTY = { index: 0, total: 0 } as const;

/**
 * Код «Прежнего текста»: один круг и имена двоих. Номер за концом — последний
 * текст. Имена не прочлись — текст виден без них.
 *
 * @see ./review-history.scode.test.ts
 */
export class ReviewHistoryScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params, data }) =>
        ReviewHistoryScreenDef.at({ ...params, page: data.index - 1 }),
    },
    next: {
      done: ({ params, data }) =>
        ReviewHistoryScreenDef.at({ ...params, page: data.index + 1 }),
    },
    toReviews: {
      done: ({ data: { streamId } }) => {
        // Кнопка видна, только когда поток известен.
        if (!streamId) throw new Error('к отзывам неизвестного потока');
        return ScopeReviewsScreenDef.at({ streamId, page: 0 });
      },
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    prev: ({ data }) => ReviewHistoryScreenCode.when(data.index > 0),
    next: ({ data }) =>
      ReviewHistoryScreenCode.when(data.index < data.total - 1),
    toReviews: ({ data }) =>
      ReviewHistoryScreenCode.when(data.streamId !== undefined),
  };

  override async load({
    params: { roundId, askedId, personId, page },
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const round = await read(GetRoundUcDef, { roundId });
    if (!round.ok) {
      return round.error.code === RoundErrors.NOT_FOUND.code
        ? ok({ status: 'missing', ...EMPTY })
        : round;
    }
    const past = ReviewPast.of(round.value);
    if (!past) return ok({ status: 'missing', ...EMPTY });
    const { closesAt, refs } = past.facts;
    const { streamId } = refs;
    if (past.isOpen)
      return ok({ status: 'open', streamId, closesAt, ...EMPTY });

    const answer = past.answerAbout(askedId, personId);
    if (!answer) return ok({ status: 'missing', ...EMPTY });
    const entries = past.entries(answer, personId);
    const total = entries.length;
    const index = Math.min(page, total - 1);
    const entry = entries[index];
    if (!entry) return ok({ status: 'none', streamId, ...EMPTY });

    const people = await People.readOrNone(read, [answer.personId, personId]);
    const [author, recipient] = [answer.personId, personId].map((id) =>
      people.nameOf(id),
    );
    return ok({
      ...{ status: 'shown', streamId, entry, index, total },
      ...(author !== undefined && { author }),
      ...(recipient !== undefined && { recipient }),
    });
  }

  private static when(condition: boolean) {
    return condition ? Availability.yes() : Availability.hidden();
  }
}
