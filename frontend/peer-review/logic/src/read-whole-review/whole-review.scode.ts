import { ReviewSaid } from '@o-scl/domain/peer-review/contract';
import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { PageWindow, People, Visible } from '@o-scl/fe-app';
import { ScopeReviewsScreenDef, WholeReviewScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewedRound } from '../shared/reviewed-round';

type Screen = typeof WholeReviewScreenDef;
type Entry = NonNullable<DataOf<Screen>['entry']>;

const MISSING = { status: 'missing', index: 0, total: 0 } as const;

/**
 * Код «Целиком»: отзыв, а за ним ответ на него, если он стоит. Номер за концом —
 * последний текст. Имена не прочлись — текст виден без них.
 *
 * @see ./whole-review.scode.test.ts
 */
export class WholeReviewScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params, data }) =>
        WholeReviewScreenDef.at({ ...params, page: data.index - 1 }),
    },
    next: {
      done: ({ params, data }) =>
        WholeReviewScreenDef.at({ ...params, page: data.index + 1 }),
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
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
    next: ({ data }) =>
      Visible.when(PageWindow.hasNext(data.index, data.total)),
    toReviews: ({ data }) => Visible.when(data.streamId !== undefined),
  };

  override async load({
    params: { roundId, askedId, personId, page },
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const found = await read(GetRoundUcDef, { roundId });
    if (!found.ok) {
      return found.error.code === RoundErrors.NOT_FOUND.code
        ? ok(MISSING)
        : found;
    }
    const round = ReviewedRound.of(found.value);
    const answer = round?.answerAbout(askedId, personId);
    const review = answer && ReviewSaid.inRound(answer, personId);
    if (!round || !answer || !review) return ok(MISSING);

    const entries: Entry[] = [
      { kind: 'review', text: review.text, at: review.writtenAt },
    ];
    const ownWord = round.ownWordOf(personId);
    if (ownWord?.text !== undefined) {
      entries.push({ kind: 'ownWord', text: ownWord.text, at: ownWord.at });
    }
    const total = entries.length;
    const index = Math.min(page, total - 1);
    const people = await People.readOrNone(read, [answer.personId, personId]);
    const [author, recipient] = [answer.personId, personId].map((id) =>
      people.nameOf(id),
    );
    return ok({
      ...{ status: 'shown', streamId: round.facts.refs.streamId },
      ...{ entry: entries[index], index, total },
      ...(author !== undefined && { author }),
      ...(recipient !== undefined && { recipient }),
    });
  }
}
