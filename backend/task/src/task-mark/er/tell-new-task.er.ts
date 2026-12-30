import { GetTaskUcDef, TaskErrors } from '@o-scl/domain/projects/contract';
import {
  TaskMarkAr,
  type TaskModuleDef,
  TellNewTaskErDef,
  WaitingTask,
} from '@o-scl/domain/task';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

type Def = typeof TellNewTaskErDef;

/**
 * Весть polis «задача досталась человеку» → «Новая задача», один раз. Шина может
 * прислать весть дважды или с опозданием, поэтому дело перечитывается, а
 * сказанное держит отметка. Очередь `tasks` — от чтения до записи отметки:
 * иначе сводка и весть скажут об одном деле дважды.
 *
 * @see ./tell-new-task.er.test.ts
 */
export class TellNewTaskEr extends ReactionFromDef<Def, TaskDeps> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(TellNewTaskErDef, deps, module);
  }

  override handleUnclaimed(event: ReactionEnvelopeOf<Def>) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handleUnclaimed(event),
    );
  }

  protected async react(
    { payload }: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { marks, kinds, quietKinds } = this.resolve;
    const { taskId, personId, kind } = payload;
    if (kind === undefined || !kinds.includes(kind)) return ok();
    if (quietKinds.includes(kind)) return ok();
    const found = await this.call(GetTaskUcDef, { taskId }, caller, trace);
    if (!found.ok) {
      return found.error.code === TaskErrors.NOT_FOUND.code ? ok() : found;
    }
    const [task] = WaitingTask.own([found.value], kinds);
    if (found.value.closed || !task?.personIds.includes(personId)) return ok();
    const at = this.now();
    const known = await marks.findOne(taskId, personId);
    const mark = known
      ? ok(known)
      : TaskMarkAr.create({ uuid: crypto.randomUUID(), task, personId }, at);
    if (!mark.ok) return mark;
    const told = mark.value.tell(task, at);
    if (!told.ok) return told;
    if (told.value === 'told') uow.register(mark.value, marks);
    return ok();
  }
}
