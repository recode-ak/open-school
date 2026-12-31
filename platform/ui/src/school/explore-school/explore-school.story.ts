import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadReviewHistoryStoryDef } from '../../peer-review/read-review-history/read-review-history.story';
import { SayOwnReviewWordStoryDef } from '../../peer-review/say-own-review-word/say-own-review-word.story';
import { WriteRoundStoryDef } from '../../peer-review/write-round/write-round.story';
import { BrowseStreamsStoryDef } from '../../streams/browse-streams/browse-streams.story';
import { SchoolCommunityScreenDef } from './school-community.screen';
import { SchoolHubScreenDef } from './school-hub.screen';
import { SchoolInfoScreenDef } from './school-info.screen';
import { SchoolReviewsScreenDef } from './school-reviews.screen';

/**
 * Сторис «Знакомство со школой»: хаб, сведения, отзывы и сообщество; из хаба
 * человек уходит в каталог потоков — `leads`; исход — главное меню.
 */
export const ExploreSchoolStoryDef = StoryDef.define({
  name: 'exploreSchool',
  label: 'Знакомство со школой',
  description:
    'Человек смотрит визитную карточку школы, её контакты и отзывы о менторах.',
  hint: 'Кто мы, где учим и что говорят выпускники',
  callers: ['user'],
  goal: 'чтобы узнать школу и решить, где учиться',
  start: SchoolHubScreenDef,
  screens: [
    SchoolHubScreenDef,
    SchoolInfoScreenDef,
    SchoolReviewsScreenDef,
    SchoolCommunityScreenDef,
  ],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Человек открывает главное меню.',
      exits: [SchoolHubScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [
    BrowseStreamsStoryDef,
    ReadReviewHistoryStoryDef,
    SayOwnReviewWordStoryDef,
    WriteRoundStoryDef,
  ],
});
