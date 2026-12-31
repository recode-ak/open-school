import { AnswerErrors } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence, Visible } from '@o-scl/fe-app';
import {
  ReviewGuideScreenDef,
  ReviewRevisionScreenDef,
  ReviewRoundScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { SentReview } from './sent-review';

type Screen = typeof ReviewRevisionScreenDef;

/**
 * Код правки отправленного отзыва: новый текст уходит сразу и возвращает в окно.
 * polis молчит — записан ли текст, неизвестно, поэтому человек остаётся здесь с
 * советом сохранить его.
 *
 * @see ./review-revision.scode.test.ts
 */
export class ReviewRevisionScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    write: {
      command: ({ params: { campaignId, recipientId }, input }) => ({
        ...{ askedId: campaignId, recipientId, text: input.text },
      }),
      done: ({ params: { campaignId } }) => ({
        to: ReviewRoundScreenDef.at({ campaignId }),
        note: ReviewRevisionScreenDef.notes.revised.with(),
      }),
      caught: ({ params }, error) => {
        const to = ReviewRevisionScreenDef.at(params);
        const { notRevised, full } = ReviewRevisionScreenDef.notes;
        if (Silence.is(error)) return { to, note: notRevised.with() };
        return error.code === AnswerErrors.TOO_LONG.code
          ? { to, note: full.with() }
          : to;
      },
    },
    guide: { done: () => ReviewGuideScreenDef.at({}) },
    toRound: {
      done: ({ params: { campaignId } }) =>
        ReviewRoundScreenDef.at({ campaignId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    write: ({ data }) => Visible.when(data.status === 'ready'),
    guide: ({ data }) => Visible.when(data.status === 'ready'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const found = await SentReview.read(read, params);
    if (!found.ok) return found;
    if (typeof found.value === 'string') return ok({ status: found.value });
    const { answer, recipient } = found.value;
    const { role: recipientRole, text, takenBackAt } = recipient;

    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId: answer.facts.refs.streamId }),
      People.read(read, [params.recipientId]),
    ]);
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    if (!people.ok) return people;
    const name = people.value.nameOf(params.recipientId);
    const { context, myRole, subjectOutcome } = answer.card;
    return ok({
      status: 'ready',
      review: {
        ...(stream.ok && { title: stream.value.title }),
        ...{ context, myRole, subjectOutcome, recipientRole },
        ...(name !== undefined && { name }),
        isOpened: answer.status === 'opened',
        ...(text !== undefined && { currentText: text }),
        ...(takenBackAt !== undefined && { takenBackAt }),
      },
    });
  }
}
