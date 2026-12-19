import { PeerReviewUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { ReviewReceivedView } from './read-scope-reviews/review-received.view';
import { ReviewRewrittenView } from './read-scope-reviews/review-rewritten.view';
import { ScopeReviewsView } from './read-scope-reviews/scope-reviews.view';
import { ReviewCampaignView } from './shared/review-campaign.view';
import { ReviewInputView } from './shared/review-input.view';
import { ReviewWindowClosedView } from './shared/review-window-closed.view';
import { ReviewGuideView } from './write-reviews/review-guide.view';
import { ReviewHubView } from './write-reviews/review-hub.view';
// gen:imports

/** Представления модуля `peer-review` в канале `chat`. */
export const peerReviewChatViews = ChatViews.of(PeerReviewUiModuleDef, [
  ReviewHubView,
  ReviewCampaignView,
  ReviewInputView,
  ReviewGuideView,
  ScopeReviewsView,
  ReviewReceivedView,
  ReviewRewrittenView,
  ReviewWindowClosedView,
  // gen:views
]);
