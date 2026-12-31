import type { CampaignAuthorRole } from '@o-scl/domain/peer-review/contract';
import type { ReviewRoundFacts } from '../shared/review-round-facts';

/** Моё открытое окно отзывов в списке. */
export type MyRound = {
  readonly askedId: string;
  readonly facts: ReviewRoundFacts;
  readonly myRole: CampaignAuthorRole;
  readonly finished: boolean;
};
