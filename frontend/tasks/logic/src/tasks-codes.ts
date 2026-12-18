import {
  MyTasksScreenDef,
  NewCaseNotificationDef,
  TasksReminderNotificationDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
import type { TasksFacts } from './tasks-facts.types';
// gen:imports

/** Реестр кода модуля `tasks`. */
export const tasksCodes = (facts: TasksFacts = {}): CodeLoaders =>
  CodeLoaders.of(TasksUiModuleDef, [
    CodeLoader.screen(
      MyTasksScreenDef,
      async () =>
        new (await import('./view-my-tasks/my-tasks.scode')).MyTasksScreenCode(
          facts.now,
        ),
    ),
    CodeLoader.notification(
      NewCaseNotificationDef,
      async () =>
        new (
          await import('./view-my-tasks/new-case.ncode')
        ).NewCaseNotificationCode(),
    ),
    CodeLoader.notification(
      TasksReminderNotificationDef,
      async () =>
        new (
          await import('./view-my-tasks/tasks-reminder.ncode')
        ).TasksReminderNotificationCode(facts.now),
    ),
    // gen:codes
  ]);
