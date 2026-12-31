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
 * не пишут. Отзыв записан или пропущен — экран сам переходит к следующему, о ком ещё
 * не написано, а после последнего — к окну; правка возвращает в окно сразу. Окно
 * закрыли, пока человек писал, — экран перечитывается и говорит об этом.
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
        to: ReviewWordsScreenCode.isEdit(at.data)
          ? ReviewWordsScreenCode.roundOf(at)
          : ReviewWordsScreenCode.nextOf(at),
        note: ReviewWordsScreenDef.notes.written.with(),
      }),
      caught: ({ params }) => ReviewWordsScreenDef.at(params),
    },
    finish: {
      command: ({ params }) => ({ askedId: params.campaignId }),
      done: (at) => ReviewWordsScreenCode.nextOf(at),
      caught: ReviewWordsScreenCode.again,
    },
    send: {
      command: ({ params }) => ({ askedId: params.campaignId }),
      done: (at) => ({
        to: ReviewWordsScreenCode.nextOf(at),
        note: ReviewWordsScreenDef.notes.written.with(),
      }),
      caught: ReviewWordsScreenCode.again,
    },
    skip: { done: (at) => ReviewWordsScreenCode.nextOf(at) },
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
    skip: ({ data: { status, review } }) =>
      Visible.when(status === 'finished' && !!review && !review.currentText),
    toRound: ({ data }) =>
      Visible.when(
        ReviewWordsScreenCode.isEdit(data) ||
          data.status === 'mentorFirst' ||
          data.status === 'noRecipient',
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
    const nextId = answer.nextAfter(recipientId)?.personId;
    return ok({
      ...{ status, closesAt },
      review: {
        ...(stream.ok && { title: stream.value.title }),
        ...{ context, myRole, subjectOutcome, recipientRole },
        ...(name !== undefined && { name }),
        ...(text !== undefined && { currentText: text }),
      },
      ...(nextId !== undefined && { nextId }),
    });
  }

  /** Отзыв уже стоит: человек пришёл поправить именно его, дальше его не ведём. */
  private static isEdit({ status, review }: DataOf<Screen>): boolean {
    return status === 'finished' && !!review?.currentText;
  }

  private static nextOf({ params: { campaignId }, data: { nextId } }: WordsAt) {
    return nextId === undefined
      ? ReviewRoundScreenDef.at({ campaignId })
      : ReviewWordsScreenDef.at({ campaignId, recipientId: nextId });
  }

  private static roundOf({ params: { campaignId } }: Pick<WordsAt, 'params'>) {
    return ReviewRoundScreenDef.at({ campaignId });
  }

  /** Тот же экран заново; polis не ответил — и слова об этом. */
  private static again(
    { params }: Pick<WordsAt, 'params'>,
    error: DomainError,
  ) {
    const to = ReviewWordsScreenDef.at(params);
    const isDown =
      Silence.is(error) || error.code === CoreErrors.SERVER_INTERNAL.code;
    return isDown ? { to, note: ReviewWordsScreenDef.notes.notNow.with() } : to;
  }
}
