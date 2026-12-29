// API домена модуля task для своего пакета реализации (включая контракт).

export * from './contract';
export { MyTasksDqs } from './my-tasks.dqs';
export type { MyTasksSlice } from './my-tasks.types';
export { ReminderTime } from './reminder-time';
export { TellExpiredTaskErDef } from './task-mark/er/tell-expired-task.er';
export { TellNewTaskErDef } from './task-mark/er/tell-new-task.er';
export { TaskMarkAr, TaskMarkArDef } from './task-mark/task-mark.ar';
export { TaskMarkState, TaskRefs, TaskView } from './task-mark/task-mark.state';
export {
  type CreateTaskMark,
  DAY_MS,
  REMIND_AT,
  REMIND_DEADLINE_DAYS,
  REMIND_FIRST_AFTER_DAYS,
  REMIND_PAUSE_DAYS,
  REMIND_REPEAT_AFTER_DAYS,
  REMIND_SLACK_MS,
  type ReminderDue,
  type RemindersDue,
} from './task-mark/task-mark.types';
export { TaskReminders } from './task-reminders.dcs';
export { WaitingTask } from './waiting-task';
export type { PolisTask } from './waiting-task.types';
// gen:exports
