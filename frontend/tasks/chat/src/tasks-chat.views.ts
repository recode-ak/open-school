import { TasksUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { MyTasksView } from './view-my-tasks/my-tasks.view';
import { NewCaseView } from './view-my-tasks/new-case.view';
// gen:imports

/** Представления модуля `tasks` в канале `chat`. */
export const tasksChatViews = ChatViews.of(TasksUiModuleDef, [
  MyTasksView,
  NewCaseView,
  // gen:views
]);
