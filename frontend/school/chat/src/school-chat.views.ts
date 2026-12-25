import { SchoolUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { SchoolCommunityView } from './explore-school/school-community.view';
import { SchoolHubView } from './explore-school/school-hub.view';
import { SchoolInfoView } from './explore-school/school-info.view';
import { SchoolReviewsView } from './explore-school/school-reviews.view';
import { AboutAgentView } from './how-agent-works/about-agent.view';

/** Представления UI-модуля `school` в беседе мессенджера: все экраны модуля (UI-06). */
export const schoolChatViews = ChatViews.of(SchoolUiModuleDef, [
  SchoolHubView,
  SchoolInfoView,
  SchoolReviewsView,
  SchoolCommunityView,
  AboutAgentView,
]);
