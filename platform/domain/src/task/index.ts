// API домена модуля task для своего пакета реализации (включая контракт).

export * from './contract';
export { MyTasksDqs } from './my-tasks.dqs';
export type { MyTasksSlice } from './my-tasks.types';
export { TaskAr, TaskArDef } from './task/task.ar';
export {
  TaskKind,
  TaskRefs,
  TaskState,
  TaskStatus,
  TaskView,
} from './task/task.state';
export {
  DAY_MS,
  type OpenTask,
  REMIND_AT,
  REMIND_DEADLINE_DAYS,
  REMIND_FIRST_AFTER_DAYS,
  REMIND_PAUSE_DAYS,
  REMIND_REPEAT_AFTER_DAYS,
  REMIND_SLACK_MS,
  type ReminderDue,
  type RemindersDue,
} from './task/task.types';
export { TaskOpeningDcs } from './task-opening.dcs';
export type {
  TaskOpening,
  TaskOpeningRequest,
} from './task-opening.types';
export { TaskReminders } from './task-reminders.dcs';
export { TaskSyncDcs } from './task-sync.dcs';
export type {
  TaskSync,
  TaskSyncItem,
  TaskSyncRequest,
} from './task-sync.types';
// gen:exports
