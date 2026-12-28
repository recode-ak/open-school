import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { BrowseCoursesStoryDef } from '../../courses/browse-courses/browse-courses.story';
import { MyStudyStoryDef } from '../../learning/my-study/my-study.story';
import { MyStreamsStoryDef } from '../../mentoring/my-streams/my-streams.story';
import { ViewProfileStoryDef } from '../../profile/view-profile/view-profile.story';
import { ExploreSchoolStoryDef } from '../../school/explore-school/explore-school.story';
import { ViewMyTasksStoryDef } from '../../tasks/view-my-tasks/view-my-tasks.story';
import { HomeMenuScreenDef } from './home-menu.screen';
// gen:imports

/**
 * Главное меню: один экран. Двери ведут в стартовые сторис разделов —
 * `leads`: школа, каталог курсов, учёба, «На мне», потоки ментора, профиль. Выходов нет:
 * меню — вход приложения, из него уходят только вглубь.
 */
export const OpenMenuStoryDef = StoryDef.define({
  name: 'openMenu',
  label: 'Главное меню',
  description:
    'Человек видит приветствие и разделы школы, доступные ему по правам, и открывает нужный.',
  hint: 'Выбери раздел',
  callers: ['user'],
  goal: 'чтобы выбрать, куда пойти дальше в школе',
  start: HomeMenuScreenDef,
  screens: [
    HomeMenuScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [
    ExploreSchoolStoryDef,
    BrowseCoursesStoryDef,
    MyStudyStoryDef,
    ViewMyTasksStoryDef,
    MyStreamsStoryDef,
    ViewProfileStoryDef,
  ],
});
