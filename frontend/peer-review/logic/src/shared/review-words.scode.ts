import { REVIEW_QUESTION_CODE } from '@o-scl/domain/peer-review/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence, Visible } from '@o-scl/fe-app';
import {
  ReviewGuideScreenDef,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewWordsScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewAnswer } from './review-answer';

type Screen = typeof ReviewWordsScreenDef;

/**
 * Код ввода отзыва: текст ложится черновиком в свой ответ, часть листа берётся
 * по адресату. Окно закрыли или отправили, пока человек писал, — экран
 * перечитывается и говорит об этом; polis молчит — текст остаётся у человека.
 *
 * @see ./review-words.scode.test.ts
 */
export class ReviewWordsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    write: {
      command: ({ params, data, input }) => {
        // `write` виден только в открытом окне, а у него данные есть.
        if (!data.review) throw new Error('отзыв пишут в закрытое окно');
        return {
          askedId: params.campaignId,
          part: data.review.part,
          personId: params.recipientId,
          question: REVIEW_QUESTION_CODE,
          said: { words: input.text },
        };
      },
      done: () => ReviewWordsScreenDef.exits.written.with(),
      caught: ({ params }, error) => {
        const to = ReviewWordsScreenDef.at(params);
        return Silence.is(error)
          ? { to, note: ReviewWordsScreenDef.notes.notWritten.with() }
          : to;
      },
    },
    guide: { done: () => ReviewGuideScreenDef.at({}) },
    toRound: {
      done: ({ params: { campaignId } }) =>
        ReviewRoundScreenDef.at({ campaignId }),
    },
    hub: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    write: ({ data }) => ReviewWordsScreenCode.whenOpen(data),
    guide: ({ data }) => ReviewWordsScreenCode.whenOpen(data),
    toRound: ({ data: { status } }) =>
      Visible.when(status === 'sent' || status === 'opened'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const mine = await read(GetMyAnswerUcDef, { askedId: params.campaignId });
    if (!mine.ok) {
      return ReviewAnswer.isAbsent(mine.error)
        ? ok({ status: 'missing' })
        : mine;
    }
    const answer = ReviewAnswer.of(mine.value);
    if (!answer) return ok({ status: 'missing' });
    const { status, facts, myRole } = answer;
    const { closesAt } = facts;
    if (status !== 'open') return ok({ status, closesAt });
    const recipient = answer.recipients.find(
      ({ personId }) => personId === params.recipientId,
    );
    if (!recipient) return ok({ status: 'noRecipient', closesAt });

    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId: facts.refs.streamId }),
      People.read(read, [params.recipientId]),
    ]);
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    if (!people.ok) return people;
    const name = people.value.nameOf(params.recipientId);
    const { part, role: recipientRole, text } = recipient;
    const { context, subjectOutcome } = answer.card;
    return ok({
      ...{ status, closesAt },
      review: {
        ...(stream.ok && { title: stream.value.title }),
        ...{ context, myRole, subjectOutcome, recipientRole, part },
        ...(name !== undefined && { name }),
        ...(text !== undefined && { currentText: text }),
      },
    });
  }

  private static whenOpen({ status }: DataOf<Screen>) {
    return status === 'open' ? Availability.yes() : Availability.hidden();
  }
}
