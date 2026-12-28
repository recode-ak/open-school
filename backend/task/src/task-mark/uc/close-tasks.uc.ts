import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { CloseTasksUcDef, type TaskModuleDef } from '@o-scl/domain/task';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

/** МОСТ ДО ФАЗЫ 3 (`PolisTasksBridge`): закрыть дело в polis, в очереди `tasks`. */
export class CloseTasksUc extends UseCaseFromDef<
  typeof CloseTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(CloseTasksUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(
    input: ParsedInputOf<typeof CloseTasksUcDef>,
    _: undefined,
    __: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const res = await this.call(CloseAppTaskUcDef, input, caller, trace);
    return res.ok ? ok({}) : res;
  }
}
