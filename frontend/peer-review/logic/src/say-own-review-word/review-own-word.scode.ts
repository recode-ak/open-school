import {
  AnswerErrors,
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { Silence } from '@o-scl/fe-app';
import { ReviewOwnWordScreenDef, ScopeReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, type Identified, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewPast } from '../shared/review-past';

type Screen = typeof ReviewOwnWordScreenDef;

/**
 * Код «Дописать своё»: слово одно на круг. Можно ли писать, решает polis; экран
 * заранее закрывает ввод тому, о ком в круге не сказано.
 *
 * @see ./review-own-word.scode.test.ts
 */
export class ReviewOwnWordScreenCode extends ScreenCode<Screen, Identified> {
  override readonly actions: Partial<ActionSteps<Screen, Identified>> = {
    write: {
      command: ({ params, input }) => ({
        ...{ roundId: params.roundId, text: input.text },
      }),
      done: ({ params }) => ({
        to: ReviewOwnWordScreenDef.at(params),
        note: ReviewOwnWordScreenDef.notes.said.with(),
      }),
      caught: ({ params }, error) => {
        const { notSaid, full, refused } = ReviewOwnWordScreenDef.notes;
        const to = ReviewOwnWordScreenDef.at(params);
        if (Silence.is(error)) return { to, note: notSaid.with() };
        const isFull = error.code === AnswerErrors.TOO_LONG.code;
        return { to, note: (isFull ? full : refused).with() };
      },
    },
    erase: {
      command: ({ params }) => ({ roundId: params.roundId, text: null }),
      done: ({ params }) => ({
        to: ReviewOwnWordScreenDef.at(params),
        note: ReviewOwnWordScreenDef.notes.erased.with(),
      }),
      caught: ({ params }, error) => {
        const to = ReviewOwnWordScreenDef.at(params);
        return Silence.is(error)
          ? { to, note: ReviewOwnWordScreenDef.notes.notErased.with() }
          : to;
      },
    },
    toReviews: {
      done: ({ data: { streamId } }) => {
        // Кнопка видна, только когда поток известен.
        if (!streamId) throw new Error('к отзывам неизвестного потока');
        return ScopeReviewsScreenDef.at({ streamId, page: 0 });
      },
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen, Identified>> =
    {
      write: ({ data }) =>
        ReviewOwnWordScreenCode.when(data.status === 'ready'),
      erase: ({ data }) =>
        ReviewOwnWordScreenCode.when(data.currentText !== undefined),
      toReviews: ({ data }) =>
        ReviewOwnWordScreenCode.when(data.streamId !== undefined),
    };

  override async load({
    params: { roundId },
    read,
    context: { subject },
  }: LoadContext<Screen, Identified>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    if (!subject) throw new Error('своё слово без человека');
    const round = await read(GetRoundUcDef, { roundId });
    if (!round.ok) {
      return round.error.code === RoundErrors.NOT_FOUND.code
        ? ok({ status: 'missing' })
        : round;
    }
    const past = ReviewPast.of(round.value);
    if (!past) return ok({ status: 'missing' });
    const { closesAt, refs } = past.facts;
    const { streamId } = refs;
    if (past.isOpen) return ok({ status: 'early', streamId, closesAt });
    if (!past.isSaidAbout(subject.uuid)) {
      return ok({ status: 'nothing', streamId });
    }

    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    const currentText = past.ownWordOf(subject.uuid)?.text;
    return ok({
      ...{ status: 'ready', streamId },
      ...(stream.ok && { title: stream.value.title }),
      ...(currentText !== undefined && { currentText }),
    });
  }

  private static when(condition: boolean) {
    return condition ? Availability.yes() : Availability.hidden();
  }
}
