import { SyncAppTasksUcDef } from '@o-scl/domain/projects/contract';
import { SyncTasksUcDef, type TaskModuleDef } from '@o-scl/domain/task';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { PolisTasksBridge } from '../../bridge/polis-tasks-bridge';
import type { TaskDeps } from '../../task.module';

/** МОСТ ДО ФАЗЫ 3 (`PolisTasksBridge`): сверить дела вида в polis, в очереди `tasks`. */
export class SyncTasksUc extends UseCaseFromDef<
  typeof SyncTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(SyncTasksUcDef, deps, module);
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
    input: ParsedInputOf<typeof SyncTasksUcDef>,
    _: undefined,
    __: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const { app, polisOf } = this.resolve;
    const list = new PolisTasksBridge(polisOf).list(input, this.now());
    const res = await this.call(SyncAppTasksUcDef, list.input(), caller, trace);
    if (!res.ok) return res;
    for (const line of list.refusals(res.value)) {
      app.logger.warn(this.def.name, line);
    }
    return ok({ opened: res.value.opened, closed: res.value.closed });
  }
}
