import { People, Silence, Visible } from '@o-scl/fe-app';
import { ReviewRoundScreenDef, ReviewTakeBackScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { SentReview } from './sent-review';

type Screen = typeof ReviewTakeBackScreenDef;

/**
 * Код вопроса о снятии: снимается отзыв об одном человеке из адреса, остальные целы.
 *
 * @see ./review-take-back.scode.test.ts
 */
export class ReviewTakeBackScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    takeBack: {
      command: ({ params: { campaignId, recipientId } }) => ({
        ...{ askedId: campaignId, recipientId, text: null },
      }),
      done: ({ params: { campaignId } }) => ({
        to: ReviewRoundScreenDef.at({ campaignId }),
        note: ReviewTakeBackScreenDef.notes.takenBack.with(),
      }),
      caught: ({ params }, error) => {
        const to = ReviewTakeBackScreenDef.at(params);
        return Silence.is(error)
          ? { to, note: ReviewTakeBackScreenDef.notes.notTakenBack.with() }
          : to;
      },
    },
    toRound: {
      done: ({ params: { campaignId } }) =>
        ReviewRoundScreenDef.at({ campaignId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    takeBack: ({ data }) => Visible.when(data.isStanding),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const found = await SentReview.read(read, params);
    if (!found.ok) return found;
    if (typeof found.value === 'string') {
      return ok({ status: found.value, isStanding: false });
    }
    const { role: recipientRole, text } = found.value.recipient;
    const people = await People.read(read, [params.recipientId]);
    if (!people.ok) return people;
    const name = people.value.nameOf(params.recipientId);
    return ok({
      ...{ status: 'ready', recipientRole, isStanding: text !== undefined },
      ...(name !== undefined && { name }),
    });
  }
}
