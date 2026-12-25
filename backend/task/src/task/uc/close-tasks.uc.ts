import { CloseTasksUcDef, type TaskModuleDef } from '@o-scl/domain/task';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

type Input = ParsedInputOf<typeof CloseTasksUcDef>;

/**
 * Закрыть задачу у всех исполнителей: открытые задачи вида и ключа получают
 * исход; открытых нет — запись не нужна.
 */
export class CloseTasksUc extends UseCaseFromDef<
  typeof CloseTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(CloseTasksUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(input: Input, _: undefined, uow: UnitOfWork) {
    const { tasks } = this.resolve;
    const at = this.now();
    for (const task of await tasks.findOpenByKey(input.kind, input.key)) {
      const res = task.close(input.outcome, at);
      if (!res.ok) return res;
      uow.register(task, tasks);
    }
    return ok({});
  }
}
