/**
 * Контракт модуля task (D-45) — вход для остального кода: паспорт модуля,
 * Def внешних операций и схемы их входа и выхода. Ar, DCS/DQS, ArDef и
 * схема entity сюда не входят.
 */

/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать утреннюю сводку (ARC-04: снаружи только через контракт). */
export { RemindTasksJobDef } from './task/job/remind-tasks.job';
/** Кто: UI-модуль `tasks` — уведомления «Новая задача» и сводка; владельцы задач — весть ждущему (`reminded`). Зачем: исполнителю открыта новая задача, пора напомнить о задачах. */
export { TaskEvents } from './task/task.events';
/**
 * `TaskKind` — кто: экран `myTasks`, параметр адреса «▶️ К задаче»; зачем:
 * форма вида задачи. `TaskOutcome` — кто: модули-владельцы задач (вход
 * `closeTasks`); зачем: исход закрытия задачи.
 */
export { TaskKind, TaskOutcome } from './task/task.state';
/** Кто: модули-владельцы задач — их реакции «закрыть» (`who-calls closeTasks`). Зачем: задача ушла у всех исполнителей. */
export { CloseTasksUcDef } from './task/uc/close-tasks.uc';
/** Кто: экраны «Мои задачи» и главное меню бота. Зачем: задачи, которые ждут меня, по одному. */
export {
  ListMyTasksUcDef,
  type MyTasksPage,
} from './task/uc/list-my-tasks.uc';
/** Кто: модули-владельцы задач — их реакции «открыть» (`who-calls openTasks`). Зачем: открыть задачу исполнителям. */
export { OpenTasksUcDef } from './task/uc/open-tasks.uc';
/** Кто: модули-владельцы задач — их задания сверки (`who-calls syncTasks`). Зачем: задачи без события и задачи на момент выпуска — привести задачи вида к тому, что ждёт у владельца. */
export { SyncTasksUcDef } from './task/uc/sync-tasks.uc';
/** Кто: сборка приложения и `dependsOn` других модулей. Зачем: паспорт модуля. */
export { TaskModuleDef } from './task.module';
/**
 * Кто: скрипт `scripts/tasks-touches.ts` (отчёт до выкатки: что уйдёт в
 * первые 09:00). Зачем: то же правило сводки и паузы, что у задания
 * `remindTasks`, без второй копии.
 */
export { TaskReminders } from './task-reminders.dcs';
