import {
  OpenTasksUcDef,
  type TaskModuleDef,
  TaskOpeningDcs,
} from '@o-scl/domain/task';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

type Input = ParsedInputOf<typeof OpenTasksUcDef>;

/**
 * Открыть задачу исполнителям: открытые задачи повода → `TaskOpeningDcs` →
 * новые и обновлённые в UoW. Id новых задач — `crypto.randomUUID`.
 */
export class OpenTasksUc extends UseCaseFromDef<
  typeof OpenTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(OpenTasksUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(input: Input, _: undefined, uow: UnitOfWork) {
    const { tasks } = this.resolve;
    const open = await tasks.findOpenByKey(input.kind, input.key);
    const res = new TaskOpeningDcs(open).apply(
      input,
      () => crypto.randomUUID(),
      this.now(),
    );
    if (!res.ok) return res;
    for (const task of [...res.value.opened, ...res.value.refreshed]) {
      uow.register(task, tasks);
    }
    return ok({});
  }
}
