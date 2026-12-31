import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Visible } from '@o-scl/fe-app';
import {
  type ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewWordsScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewAnswer } from './review-answer';
import type { Recipient } from './review-answer.types';

type Screen = typeof ReviewRoundScreenDef;

/** Подпись строки, пока имени адресата нет в профилях. */
const UNNAMED = 'Адресат';

/**
 * Код окна отзывов: о ком написано и о ком ещё можно. Адрес недоверенный: свой
 * ответ читается первым, и чужое окно, прежняя кнопка и не наш круг дают один
 * `missing`. Пока ответ не закончен, пишут только о первом.
 *
 * @see ./review-round.scode.test.ts
 */
export class ReviewRoundScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    open: { done: ReviewRoundScreenCode.wordsAt },
    revise: { done: ReviewRoundScreenCode.wordsAt },
    hub: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    open: ({ data }) => Visible.when(!!data.campaign?.unwritten.length),
    revise: ({ data }) => Visible.when(!!data.campaign?.written.length),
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
    const { status, recipients, first, myRole } = answer;
    if (status === 'closed' || status === 'returned') return ok({ status });

    const { streamId, subjectId } = answer.facts.refs;
    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId }),
      People.read(
        read,
        recipients.map(({ personId }) => personId),
      ),
    ]);
    if (!stream.ok) return stream;
    if (!people.ok) return people;
    // Ментор пишет об одном студенте — он же и адресат, отдельно не читается.
    const subjectName =
      myRole === 'mentor' ? people.value.nameOf(subjectId) : undefined;
    const rowOf = ({ personId: userId, role }: Recipient) => {
      const name = people.value.nameOf(userId);
      return {
        ...{ userId, label: name ?? UNNAMED, role },
        ...(name !== undefined && { name }),
      };
    };
    const isDone = status === 'finished';
    const written = isDone ? recipients.filter(({ text }) => text) : [];
    const unwritten = isDone
      ? recipients.filter(({ text }) => !text)
      : recipients.filter((one) => one.personId === first?.personId);
    return ok({
      status,
      campaign: {
        ...{ title: stream.value.title, ...answer.card },
        ...(subjectName !== undefined && { subjectName }),
        written: written.map(rowOf),
        unwritten: unwritten.map(rowOf),
      },
    });
  }

  /** Строка списка → ввод отзыва об этом человеке. */
  private static wordsAt({
    params: { campaignId },
    input,
  }: {
    readonly params: { readonly campaignId: string };
    readonly input: { readonly userId: string };
  }) {
    return ReviewWordsScreenDef.at({ campaignId, recipientId: input.userId });
  }
}
