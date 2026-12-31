import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence, Visible } from '@o-scl/fe-app';
import {
  ReviewRevisionScreenDef,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewTakeBackScreenDef,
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
import { SentReview } from './sent-review';

type Screen = typeof ReviewRoundScreenDef;

/** Подпись строки, пока имени адресата нет в профилях. */
const UNNAMED = 'Адресат';

/**
 * Код окна отзывов. Адрес недоверенный: свой ответ читается первым, и чужое
 * окно, прежняя кнопка и не наш круг дают один `missing`. После «Готово» и при
 * любом его отказе окно перечитывается — показывает, что есть.
 *
 * @see ./review-round.scode.test.ts
 */
export class ReviewRoundScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    open: {
      done: (at) =>
        ReviewWordsScreenDef.at(ReviewRoundScreenCode.addressOf(at)),
    },
    finish: {
      command: ({ params }) => ({ askedId: params.campaignId }),
      done: ({ params }) => ReviewRoundScreenDef.at(params),
      caught: ({ params }, error) => {
        const to = ReviewRoundScreenDef.at(params);
        return Silence.is(error)
          ? { to, note: ReviewRoundScreenDef.notes.notFinished.with() }
          : to;
      },
    },
    revise: {
      done: (at) =>
        ReviewRevisionScreenDef.at(ReviewRoundScreenCode.addressOf(at)),
    },
    takeBack: {
      done: (at) =>
        ReviewTakeBackScreenDef.at(ReviewRoundScreenCode.addressOf(at)),
    },
    rewrite: {
      done: (at) =>
        ReviewRevisionScreenDef.at(ReviewRoundScreenCode.addressOf(at)),
    },
    hub: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    open: ({ data }) =>
      data.status === 'open' ? Availability.yes() : Availability.hidden(),
    finish: ({ data }) =>
      data.status === 'open' && data.campaign && data.campaign.done > 0
        ? Availability.yes()
        : Availability.hidden(),
    revise: ({ data }) => Visible.when(!!data.campaign?.sent?.written.length),
    takeBack: ({ data }) => Visible.when(!!data.campaign?.sent?.written.length),
    rewrite: ({ data }) =>
      Visible.when(!!data.campaign?.sent?.unwritten.length),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const found = await SentReview.answerOf(read, params.campaignId);
    if (!found.ok) return found;
    const answer = found.value;
    if (!answer) return ok({ status: 'missing' });
    const { status, recipients, myRole } = answer;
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
    const rowsOf = (isStanding: boolean) =>
      recipients
        .filter(({ text }) => (text !== undefined) === isStanding)
        .map(({ personId: userId }) => ({
          ...{ userId, label: people.value.nameOf(userId) ?? UNNAMED },
        }));
    return ok({
      status,
      campaign: {
        ...{ title: stream.value.title, ...answer.card },
        ...(subjectName !== undefined && { subjectName }),
        ...{ done: answer.done, total: recipients.length },
        ...(answer.isSent && {
          sent: { written: rowsOf(true), unwritten: rowsOf(false) },
        }),
        recipients: recipients.map((one) => {
          const { personId: userId, role, text, takenBackAt } = one;
          const name = people.value.nameOf(userId);
          return {
            ...{ userId, label: name ?? UNNAMED, role },
            ...(name !== undefined && { name }),
            hasMyReview: text !== undefined,
            ...(takenBackAt !== undefined && { takenBackAt }),
          };
        }),
      },
    });
  }

  /** Строка списка → адрес отзыва об этом человеке. */
  private static addressOf({
    params,
    input,
  }: {
    readonly params: { readonly campaignId: string };
    readonly input: { readonly userId: string };
  }) {
    return { campaignId: params.campaignId, recipientId: input.userId };
  }
}
