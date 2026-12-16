import {
  OpenOutcomeDueTaskErDef,
  OutcomeDueTask,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof OpenOutcomeDueTaskErDef;

/**
 * Студент прошёл программу — дело «Пора поставить итог» ментору потока:
 * `openTasks` с конвертом `OutcomeDueTask` (тем же, что у сверки), громко.
 * Потока нет — дела нет (сверка его тоже не заведёт), предупреждение в лог.
 * Отказ модуля задач — ответ реакции (лог), остаток заведёт сверка.
 */
export class OpenOutcomeDueTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenOutcomeDueTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { studentId, userId, streamId } = event.payload;
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) {
      this.resolve.app.logger.warn(
        this.def.name,
        'Поток записи не найден — дела нет',
        { streamId, studentId },
      );
      return ok();
    }
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.outcomeDue,
        ...OutcomeDueTask.of(
          { studentId, userId, streamId },
          stream.mentorId(),
        ),
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
