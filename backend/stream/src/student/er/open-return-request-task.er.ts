import {
  OpenReturnRequestTaskErDef,
  ReturnRequestTask,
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

type Def = typeof OpenReturnRequestTaskErDef;

/**
 * Ушедший попросился обратно — задача ментору потока: `openTasks` с конвертом
 * `ReturnRequestTask` (тем же, что у сверки), громко. Потока нет — задачи нет
 * (сверка её тоже не заведёт), предупреждение в лог. Отказ модуля задач —
 * ответ реакции (лог); пропущенная задача чинит сверка `syncStudentTasks`.
 */
export class OpenReturnRequestTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenReturnRequestTaskErDef, deps, module);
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
        'Поток просьбы не найден — задачи нет',
        { streamId, studentId },
      );
      return ok();
    }
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.returnRequest,
        ...ReturnRequestTask.of(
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
