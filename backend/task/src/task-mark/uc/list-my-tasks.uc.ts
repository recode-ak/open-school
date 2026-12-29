import {
  ListPersonTasksUcDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  ListMyTasksUcDef,
  MyTasksDqs,
  type TaskModuleDef,
  WaitingTask,
} from '@o-scl/domain/task';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

type Input = ParsedInputOf<typeof ListMyTasksUcDef>;

/**
 * Открытые задачи человека по одной: дела субъекта из polis → свои виды →
 * `MyTasksDqs` (истёкшие к «сейчас» он не считает). Задача из входа ищется
 * только среди них: чужое неотличимо от несуществующего. Ничего не пишет.
 *
 * @see ./list-my-tasks.uc.test.ts
 */
export class ListMyTasksUc extends UseCaseFromDef<
  typeof ListMyTasksUcDef,
  TaskDeps,
  undefined,
  Identified
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(ListMyTasksUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(
    input: Input,
    _: undefined,
    __: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const { kinds } = this.resolve;
    const mine = await this.call(
      ListPersonTasksUcDef,
      { personId: this.subject(caller).uuid, app: SCHOOL_APP },
      caller,
      trace,
    );
    if (!mine.ok) return mine;
    const dqs = new MyTasksDqs(WaitingTask.own(mine.value, kinds), this.now());
    const found = input.task && dqs.pageOf(input.task.kind, input.task.key);
    const { total, page, task } = dqs.page(found ?? input.page ?? 0);
    return ok(task ? { total, page, task: task.view() } : { total, page });
  }
}
