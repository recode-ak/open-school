export * from 'open-polis/projects';
/** Кто: сверки задач приложения (`backend/*`). Зачем: вход `syncAppTasks` без того, на чём polis отказал бы всему списку, и слова об отказах строк. */
export { AppTaskList } from './app-task-list';
export type { AppTaskRow } from './app-task-list.types';
/** Временно (D-DEBT-68): вложенных целей в пакете ещё нет. Кто: учёба (`backend/stream`) и сборка. */
export { AddGoalUcDef, ProjectsModuleDef } from './nested-goals';
/** Кто: модули, пишущие задачи в polis (`backend/*`), и сборка. Зачем: одна очередь на имя у записи и сверки. */
export type { TaskTurns } from './task-turns.types';
