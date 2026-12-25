import { TaskModuleDef } from '@o-scl/domain/task';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import { RemindTasksJob } from './task/job/remind-tasks.job';
import type { TaskRepo } from './task/task.repo';
import { CloseTasksUc } from './task/uc/close-tasks.uc';
import { ListMyTasksUc } from './task/uc/list-my-tasks.uc';
import { OpenTasksUc } from './task/uc/open-tasks.uc';
import { SyncTasksUc } from './task/uc/sync-tasks.uc';
// gen:defs:imports

/**
 * Резолвер модуля: зависимости фреймворка (`ModuleDeps`), репозиторий задач
 * и виды задач со своей цепочкой касаний. Фасадов нет: модуль задач ни от кого
 * не зависит.
 */
export type TaskDeps = ModuleDeps & {
  readonly tasks: TaskRepo;
  /**
   * Виды задач, которые напоминают о себе сами (своя цепочка касаний у
   * владельца): в утреннюю сводку не входят. Модуль задач о видах не знает
   * (D-OS-19) — список собирает сборка из констант владельцев; новый вид по
   * умолчанию в сводке.
   */
  readonly selfTouchedKinds: readonly string[];
  // gen:deps
};

/** Карта «Def → класс» модуля task (API-05). */
export const taskMap = {
  useCases: {
    openTasks: OpenTasksUc,
    closeTasks: CloseTasksUc,
    listMyTasks: ListMyTasksUc,
    syncTasks: SyncTasksUc,
    // gen:defs:useCases
  },
  reactions: {
    // gen:defs:reactions
  },
  jobs: {
    remindTasks: RemindTasksJob,
    // gen:defs:jobs
  },
} satisfies ModuleMap<typeof TaskModuleDef, TaskDeps, Identified>;

/** Модуль task с зависимостями — для сборки приложения. */
export function createTaskModule(deps: TaskDeps) {
  return new ModuleFromDef<typeof TaskModuleDef, TaskDeps, Identified>(
    TaskModuleDef,
    taskMap,
    deps,
  );
}
