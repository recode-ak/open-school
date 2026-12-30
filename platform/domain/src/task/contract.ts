/**
 * Контракт модуля task (D-45) — вход для остального кода: паспорт модуля,
 * Def внешних операций и схемы их входа и выхода. Ar, DCS/DQS, ArDef и
 * схема entity сюда не входят.
 */

/** Кто: задание «Напомнить об анкетах курса» (`backend/wish`). Зачем: напоминать в те же часы, что и о задачах. */
export { ReminderTime } from './reminder-time';
/** Кто: сборка приложения и `dependsOn` других модулей. Зачем: паспорт модуля. */
export { TaskModuleDef } from './task.module';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать утреннюю сводку (ARC-04: снаружи только через контракт). */
export { RemindTasksJobDef } from './task-mark/job/remind-tasks.job';
/** Кто: UI-модуль `tasks` — уведомления «Новая задача» и сводка; владельцы задач — весть ждущему (`reminded`). Зачем: исполнителю открыта новая задача, пора напомнить о задачах. */
export { TaskMarkEvents } from './task-mark/task-mark.events';
/**
 * `TaskKind` — кто: экран `myTasks`, параметр адреса «▶️ К задаче»; зачем:
 * форма вида задачи.
 */
export { TaskKind } from './task-mark/task-mark.state';
/** Кто: экраны «На мне» и главное меню бота. Зачем: задачи, которые ждут меня, по одному. */
export {
  ListMyTasksUcDef,
  type MyTasksPage,
} from './task-mark/uc/list-my-tasks.uc';
