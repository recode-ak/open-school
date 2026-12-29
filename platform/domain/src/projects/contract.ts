export * from 'open-polis/projects';
/** Кто: команды людей, после которых дела больше не ждут (`backend/*`). Зачем: одно правило отказа — молчание polis останавливает команду, прочее нет. */
export { AppTaskCloser } from './app-task-closer';
/** Кто: команды, меняющие дела школы (`backend/*`). Зачем: сравнить, кого ждали и кого ждут, и звать polis только на перемену. */
export { AppTaskDiff } from './app-task-diff';
/** Кто: сверки задач приложения (`backend/*`). Зачем: вход `syncAppTasks` без того, на чём polis отказал бы всему списку, и слова об отказах строк. */
export { AppTaskList } from './app-task-list';
export type {
  AppTask,
  AppTaskClosing,
  AppTaskRow,
  AppTaskSync,
  KeepsAppTask,
} from './app-task-list.types';
/** Кто: сверки задач приложения (`backend/*`). Зачем: один порядок у всех видов — снять устаревшие, отдать полный список, записать перемены в журнал. */
export { AppTaskSyncer } from './app-task-syncer';
/** Кто: читающие дела школы (`backend/*`) и сборка. Зачем: polis отдаёт дела по имени приложения. */
export { SCHOOL_APP } from './school-app.const';
/** Кто: модули, пишущие задачи в polis (`backend/*`), и сборка. Зачем: одна очередь на имя у записи и сверки. */
export type { TaskTurns } from './task-turns.types';
