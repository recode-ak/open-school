import { UiModuleDef } from 'dmg-ui';
import { TaskKindSocketDef } from './shared/task-kind.socket';
import { MyTasksScreenDef } from './view-my-tasks/my-tasks.screen';
import { NewCaseNotificationDef } from './view-my-tasks/new-case.notification';
import { TasksReminderNotificationDef } from './view-my-tasks/tasks-reminder.notification';
import { ViewMyTasksStoryDef } from './view-my-tasks/view-my-tasks.story';
// gen:imports

/** UI-модуль «Мои задачи»: задачи, которые ждут человека, по одному. */
export const TasksUiModuleDef = UiModuleDef.define({
  name: 'tasks',
  label: 'Мои задачи',
  description:
    'Задачи, которые ждут меня: карточки по одной, давние первыми, с действием прямо на карточке.',
  screens: [
    MyTasksScreenDef,
    // gen:screens
  ],
  stories: [
    ViewMyTasksStoryDef,
    // gen:stories
  ],
  notifications: [
    NewCaseNotificationDef,
    TasksReminderNotificationDef,
    // gen:notifications
  ],
  sockets: [
    TaskKindSocketDef,
    // gen:sockets
  ],
});
