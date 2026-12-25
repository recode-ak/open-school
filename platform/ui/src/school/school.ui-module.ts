import { UiModuleDef } from 'dmg-ui';
import { ExploreSchoolStoryDef } from './explore-school/explore-school.story';
import { SchoolCommunityScreenDef } from './explore-school/school-community.screen';
import { SchoolHubScreenDef } from './explore-school/school-hub.screen';
import { SchoolInfoScreenDef } from './explore-school/school-info.screen';
import { SchoolReviewsScreenDef } from './explore-school/school-reviews.screen';
import { AboutAgentScreenDef } from './how-agent-works/about-agent.screen';
import { HowAgentWorksStoryDef } from './how-agent-works/how-agent-works.story';

/** UI-модуль школы: пять экранов и две сторис. */
export const SchoolUiModuleDef = UiModuleDef.define({
  name: 'school',
  label: 'Школа',
  description:
    'Визитная карточка школы: контакты, отзывы о менторах, сообщество и рассказ об агенте.',
  screens: [
    SchoolHubScreenDef,
    SchoolInfoScreenDef,
    SchoolReviewsScreenDef,
    SchoolCommunityScreenDef,
    AboutAgentScreenDef,
  ],
  stories: [ExploreSchoolStoryDef, HowAgentWorksStoryDef],
});
