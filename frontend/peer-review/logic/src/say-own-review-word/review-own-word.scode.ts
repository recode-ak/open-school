import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { Silence, Visible } from '@o-scl/fe-app';
import { ReviewOwnWordScreenDef, ScopeReviewsScreenDef } from '@o-scl/ui';
import { type DomainError, type Identified, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewedRound } from '../shared/reviewed-round';

type Screen = typeof ReviewOwnWordScreenDef;

/**
 * Код «Ответить»: ответ один на круг. Можно ли писать, решает polis; экран заранее
 * закрывает ввод тому, о ком в круге не сказано.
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
      caught: ({ params }) => {
        const to = ReviewOwnWordScreenDef.at(params);
        return { to, note: ReviewOwnWordScreenDef.notes.refused.with() };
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
      write: ({ data }) => Visible.when(data.status === 'ready'),
      toReviews: ({ data }) => Visible.when(data.streamId !== undefined),
    };

  override async load({
    params: { roundId },
    read,
    context: { subject },
  }: LoadContext<Screen, Identified>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    if (!subject) throw new Error('ответ на отзывы без человека');
    const found = await read(GetRoundUcDef, { roundId });
    if (!found.ok) {
      return found.error.code === RoundErrors.NOT_FOUND.code
        ? ok({ status: 'missing' })
        : found;
    }
    const round = ReviewedRound.of(found.value);
    if (!round) return ok({ status: 'missing' });
    const { closesAt, refs } = round.facts;
    const { streamId } = refs;
    if (round.isOpen) return ok({ status: 'early', streamId, closesAt });
    if (!round.isSaidAbout(subject.uuid)) {
      return ok({ status: 'nothing', streamId });
    }

    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    const currentText = round.ownWordOf(subject.uuid)?.text;
    return ok({
      ...{ status: 'ready', streamId },
      ...(stream.ok && { title: stream.value.title }),
      ...(currentText !== undefined && { currentText }),
    });
  }
}
