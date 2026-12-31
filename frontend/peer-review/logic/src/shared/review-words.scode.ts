import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence, Visible } from '@o-scl/fe-app';
import {
  ReviewGuideScreenDef,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewWordsScreenDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewAnswer } from './review-answer';
import type { WordsAt } from './review-words.types';

type Screen = typeof ReviewWordsScreenDef;

/**
 * Код ввода отзыва. Первый — о менторе, а у ментора о студенте: до него о соучениках
 * не пишут. Записан или пропущен — дальше всегда окно, где текста не ждут: сообщение,
 * посланное следом, иначе легло бы отзывом о другом человеке. Ввод о человеке
 * открывает только кнопка с его именем. Окно закрыли, пока человек писал, — экран
 * перечитывается и говорит об этом.
 *
 * @see ./review-words.scode.test.ts
 */
export class ReviewWordsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    write: {
      command: ({ params: { campaignId, recipientId }, input }) => ({
        ...{ askedId: campaignId, recipientId, text: input.text },
      }),
      done: (at) => ({
        to: ReviewWordsScreenCode.roundOf(at),
        note: ReviewWordsScreenDef.notes.written.with(),
      }),
      caught: ({ params }) => ReviewWordsScreenDef.at(params),
    },
    finish: {
      command: ({ params }) => ({ askedId: params.campaignId }),
      done: (at) => ReviewWordsScreenCode.roundOf(at),
      caught: ReviewWordsScreenCode.again,
    },
    send: {
      command: ({ params }) => ({ askedId: params.campaignId }),
      done: (at) => ({
        to: ReviewWordsScreenCode.roundOf(at),
        note: ReviewWordsScreenDef.notes.written.with(),
      }),
      caught: ReviewWordsScreenCode.again,
    },
    guide: { done: () => ReviewGuideScreenDef.at({}) },
    toRound: { done: (at) => ReviewWordsScreenCode.roundOf(at) },
    hub: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    write: ({ data }) => Visible.when(!!data.review),
    guide: ({ data }) => Visible.when(!!data.review),
    finish: ({ data: { status, review } }) =>
      Visible.when(status === 'open' && !!review && !review.currentText),
    send: ({ data: { status, review } }) =>
      Visible.when(status === 'open' && !!review?.currentText),
    toRound: ({ data: { status } }) =>
      Visible.when(
        status === 'finished' ||
          status === 'mentorFirst' ||
          status === 'noRecipient',
      ),
  };

  override async load({
    params: { campaignId: askedId, recipientId },
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const mine = await read(GetMyAnswerUcDef, { askedId });
    if (!mine.ok) {
      return ReviewAnswer.isAbsent(mine.error)
        ? ok({ status: 'missing' })
        : mine;
    }
    const answer = ReviewAnswer.of(mine.value);
    if (!answer) return ok({ status: 'missing' });
    const { status, facts, myRole, first } = answer;
    const { closesAt } = facts;
    if (status === 'closed' || status === 'returned') {
      return ok({ status, closesAt });
    }
    const recipient = answer.recipients.find(
      ({ personId }) => personId === recipientId,
    );
    if (!recipient) return ok({ status: 'noRecipient', closesAt });
    if (status === 'open' && recipientId !== first?.personId) {
      return ok({ status: 'mentorFirst', closesAt });
    }

    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId: facts.refs.streamId }),
      People.read(read, [recipientId]),
    ]);
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    if (!people.ok) return people;
    const name = people.value.nameOf(recipientId);
    const { role: recipientRole, text } = recipient;
    const { context, subjectOutcome } = answer.card;
    return ok({
      ...{ status, closesAt },
      review: {
        ...(stream.ok && { title: stream.value.title }),
        ...{ context, myRole, subjectOutcome, recipientRole },
        ...(name !== undefined && { name }),
        ...(text !== undefined && { currentText: text }),
      },
    });
  }

  private static roundOf({ params: { campaignId } }: WordsAt) {
    return ReviewRoundScreenDef.at({ campaignId });
  }

  /** Тот же экран заново; polis не ответил — и слова об этом. */
  private static again({ params }: WordsAt, error: DomainError) {
    const to = ReviewWordsScreenDef.at(params);
    const isDown =
      Silence.is(error) || error.code === CoreErrors.SERVER_INTERNAL.code;
    return isDown ? { to, note: ReviewWordsScreenDef.notes.notNow.with() } : to;
  }
}
