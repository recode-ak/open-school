import { UiModuleDef } from 'dmg-ui';
import { OpenSchoolAgentUi } from '../open-school-agent-ui';
import { ExploreSchoolStoryDef } from './explore-school/explore-school.story';
import { SchoolCommunityScreenDef } from './explore-school/school-community.screen';
import { SchoolHubScreenDef } from './explore-school/school-hub.screen';
import { SchoolInfoScreenDef } from './explore-school/school-info.screen';
import { SchoolReviewsScreenDef } from './explore-school/school-reviews.screen';
import { ABOUT_AGENT_TEXT } from './how-agent-works/about-agent.const';
import { AboutAgentScreenDef } from './how-agent-works/about-agent.screen';
import { HowAgentWorksStoryDef } from './how-agent-works/how-agent-works.story';

/**
 * UI-модуль школы: пять экранов и две сторис. Карточка справки об агенте —
 * здесь, рядом с рассказом о нём: модуль агента собирает пакет, своей карточки
 * ему не задать.
 */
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
  help: {
    agent: {
      label: 'Работа с агентом',
      text: `Спроси своими словами: кнопка ниже или команда /agent.\n\n${ABOUT_AGENT_TEXT}`,
      open: {
        label: 'Спросить',
        address: () => OpenSchoolAgentUi.screen.at({ fresh: true }),
      },
    },
  },
});
