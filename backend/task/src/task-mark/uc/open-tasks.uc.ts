import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { OpenTasksUcDef, type TaskModuleDef } from '@o-scl/domain/task';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { PolisTasksBridge } from '../../bridge/polis-tasks-bridge';
import type { TaskDeps } from '../../task.module';

/** МОСТ ДО ФАЗЫ 3 (`PolisTasksBridge`): открыть дело в polis, в очереди `tasks`. */
export class OpenTasksUc extends UseCaseFromDef<
  typeof OpenTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(OpenTasksUcDef, deps, module);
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
    input: ParsedInputOf<typeof OpenTasksUcDef>,
    _: undefined,
    __: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const bridge = new PolisTasksBridge(this.resolve.polisOf);
    const task = bridge.opening(input, this.now());
    if (task === undefined) return ok({});
    const res = await this.call(OpenAppTaskUcDef, task, caller, trace);
    return res.ok ? ok({}) : res;
  }
}
