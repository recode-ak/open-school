import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { TaskModuleDef, type TaskRefs } from '@o-scl/domain/task';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import { TellExpiredTaskEr } from './task-mark/er/tell-expired-task.er';
import { TellNewTaskEr } from './task-mark/er/tell-new-task.er';
import { RemindTasksJob } from './task-mark/job/remind-tasks.job';
import type { TaskMarkRepo } from './task-mark/task-mark.repo';
import { CloseTasksUc } from './task-mark/uc/close-tasks.uc';
import { ListMyTasksUc } from './task-mark/uc/list-my-tasks.uc';
import { OpenTasksUc } from './task-mark/uc/open-tasks.uc';
import { SyncTasksUc } from './task-mark/uc/sync-tasks.uc';
// gen:defs:imports

/** Резолвер модуля: задачи — в polis (фасад `projects`), своё — отметки. */
export type TaskDeps = ModuleDeps & {
  readonly marks: TaskMarkRepo;
  /**
   * Виды «На мне». У приложения одно имя на все дела, и polis вместе с ними
   * отдаёт уроки; что не в списке, модуль пропускает. Собирает сборка из
   * констант владельцев (D-OS-19): новый вид без неё не виден.
   */
  readonly kinds: readonly string[];
  /**
   * Виды задач, которые напоминают о себе сами (своя цепочка касаний у
   * владельца): в утреннюю сводку не входят. Тоже от сборки; новый вид по
   * умолчанию в сводке.
   */
  readonly selfTouchedKinds: readonly string[];
  /** Очередь `tasks`: приём вести, сводка и сверка идут по одному. */
  readonly taskTurns: TaskTurns;
  /** Только мосту до фазы 3: в каком полисе дело — по его `refs`. */
  readonly polisOf: (refs: TaskRefs) => string;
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
    tellNewTask: TellNewTaskEr,
    tellExpiredTask: TellExpiredTaskEr,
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
