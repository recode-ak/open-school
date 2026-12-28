import {
  ListMyTasksUcDef,
  MyTasksDqs,
  type TaskModuleDef,
} from '@o-scl/domain/task';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

type Input = ParsedInputOf<typeof ListMyTasksUcDef>;

/**
 * Открытые задачи человека по одной: исполнитель — субъект вызывающего, его открытые
 * задачи → `MyTasksDqs` (истёкшие к «сейчас» он не считает); задача из входа ищется только среди них — чужое
 * неотличимо от несуществующего. Задача страницы — `view()`. Ничего не пишет.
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
  ) {
    const mine = await this.resolve.tasks.findOpenByExecutor(
      this.subject(caller).uuid,
    );
    const dqs = new MyTasksDqs(mine, this.now());
    const found = input.task && dqs.pageOf(input.task.kind, input.task.key);
    const { total, page, task } = dqs.page(found ?? input.page ?? 0);
    return ok(task ? { total, page, task: task.view() } : { total, page });
  }
}
