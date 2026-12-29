// Вход пакета реализации task для корня сборки (ARC-07, D-52): фабрика
// модуля и репозитории. UC, ER и Job снаружи не видны.
export { TaskMarkJsonRepo } from './infra/task-mark.json-repo';
export { createTaskModule, type TaskDeps } from './task.module';
export type { TaskMarkRepo } from './task-mark/task-mark.repo';
export { RemindedMarks } from './tasks-move/reminded-marks';
// gen:exports
