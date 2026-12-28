import { GetTaskUcDef, TaskErrors } from '@o-scl/domain/projects/contract';
import {
  TaskMarkAr,
  type TaskModuleDef,
  TellExpiredTaskErDef,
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

type Def = typeof TellExpiredTaskErDef;

/**
 * Весть polis «задача закрыта» с исходом `expired` → событие каждому, кого она
 * ждала, один раз. Людей и `refs` в вести нет, их отдаёт само дело. Прочие
 * исходы людям не рассказываем: о них говорит владелец. Очередь `tasks` — как
 * у `TellNewTaskEr`.
 *
 * @see ./tell-expired-task.er.test.ts
 */
export class TellExpiredTaskEr extends ReactionFromDef<Def, TaskDeps> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(TellExpiredTaskErDef, deps, module);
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
    const { marks, kinds } = this.resolve;
    const { taskId, kind, outcome } = payload;
    if (outcome !== 'expired') return ok();
    if (kind === undefined || !kinds.includes(kind)) return ok();
    const found = await this.call(GetTaskUcDef, { taskId }, caller, trace);
    if (!found.ok) {
      return found.error.code === TaskErrors.NOT_FOUND.code ? ok() : found;
    }
    const [task] = WaitingTask.own([found.value], kinds);
    if (task === undefined) return ok();
    const at = this.now();
    for (const personId of task.personIds) {
      const known = await marks.findOne(taskId, personId);
      const mark = known
        ? ok(known)
        : TaskMarkAr.create({ uuid: crypto.randomUUID(), task, personId }, at);
      if (!mark.ok) return mark;
      const told = mark.value.expire(task, at);
      if (!told.ok) return told;
      if (told.value === 'expired') uow.register(mark.value, marks);
    }
    return ok();
  }
}
