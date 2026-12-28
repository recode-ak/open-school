// Вход пакета реализации task для корня сборки (ARC-07, D-52): фабрика
// модуля и репозитории. UC, ER и Job снаружи не видны.
/** Кто: `runners/bot`. Зачем: боевой запуск с мостом — отказ (D-DEBT-69). */
export { PolisTasksBridge } from './bridge/polis-tasks-bridge';
export { TaskMarkJsonRepo } from './infra/task-mark.json-repo';
export { createTaskModule, type TaskDeps } from './task.module';
export type { TaskMarkRepo } from './task-mark/task-mark.repo';
// gen:exports
