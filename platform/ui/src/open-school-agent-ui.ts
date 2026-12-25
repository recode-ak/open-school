import { OpenSchoolAgentManifest } from '@o-scl/domain';
import { AgentUi } from 'dmg-ui/agent';
import { BrowseCoursesStoryDef } from './courses/browse-courses/browse-courses.story';
import { CourseCardScreenDef } from './courses/browse-courses/course-card.screen';
import { MyStudyStoryDef } from './learning/my-study/my-study.story';
import { StudyHubScreenDef } from './learning/my-study/study-hub.screen';
import { MentorStreamsScreenDef } from './mentoring/my-streams/mentor-streams.screen';
import { MyStreamsStoryDef } from './mentoring/my-streams/my-streams.story';
import { ProfileScreenDef } from './profile/view-profile/profile.screen';
import { ViewProfileStoryDef } from './profile/view-profile/view-profile.story';
import { AboutAgentScreenDef } from './school/how-agent-works/about-agent.screen';
import { HowAgentWorksStoryDef } from './school/how-agent-works/how-agent-works.story';
import { MyTasksScreenDef } from './tasks/view-my-tasks/my-tasks.screen';
import { ViewMyTasksStoryDef } from './tasks/view-my-tasks/view-my-tasks.story';

/**
 * Разговор с агентом школы: ответ ведёт кнопкой в один из шести разделов.
 * Тип назван: экран «Как работает агент» ведёт обратно сюда.
 */
export const OpenSchoolAgentUi: AgentUi = AgentUi.define({
  agent: OpenSchoolAgentManifest,
  texts: {
    invitation:
      '💬 Спроси о школе своими словами: об учёбе, потоке, курсе, отзывах. Отвечает ИИ (DeepSeek), он может ошибиться.',
    failed:
      'Сейчас ответить не получилось. Попробуй позже или посмотри в меню бота.',
    exit: 'Вернуться в меню',
  },
  places: {
    tasks: {
      label: 'Мои задачи',
      story: () => ViewMyTasksStoryDef,
      address: () => MyTasksScreenDef.at({}),
    },
    study: {
      label: 'Моя учёба',
      story: () => MyStudyStoryDef,
      address: () => StudyHubScreenDef.at({}),
    },
    streams: {
      label: 'Мои потоки',
      story: () => MyStreamsStoryDef,
      address: () => MentorStreamsScreenDef.at({}),
    },
    courses: {
      label: 'Курсы',
      story: () => BrowseCoursesStoryDef,
      address: () => CourseCardScreenDef.at({}),
    },
    profile: {
      label: 'Профиль',
      story: () => ViewProfileStoryDef,
      address: () => ProfileScreenDef.at({}),
    },
    about: {
      label: 'Как работает агент',
      story: () => HowAgentWorksStoryDef,
      address: () => AboutAgentScreenDef.at({}),
    },
  },
});
