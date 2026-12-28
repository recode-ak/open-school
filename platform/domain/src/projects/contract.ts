export * from 'open-polis/projects';
/** Кто: сверки задач приложения (`backend/*`). Зачем: вход `syncAppTasks` без того, на чём polis отказал бы всему списку, и слова об отказах строк. */
export { AppTaskList } from './app-task-list';
export type { AppTaskRow, AppTaskSync } from './app-task-list.types';
/** Кто: читающие дела школы (`backend/*`) и сборка. Зачем: polis отдаёт дела по имени приложения. */
export { SCHOOL_APP } from './school-app.const';
/** Кто: модули, пишущие задачи в polis (`backend/*`), и сборка. Зачем: одна очередь на имя у записи и сверки. */
export type { TaskTurns } from './task-turns.types';
