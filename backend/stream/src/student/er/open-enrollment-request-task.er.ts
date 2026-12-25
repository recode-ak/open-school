import {
  EnrollmentRequestTask,
  OpenEnrollmentRequestTaskErDef,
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

type Def = typeof OpenEnrollmentRequestTaskErDef;

/**
 * Заявка в идущий поток ждёт решения — задача ментору потока: `openTasks` с
 * конвертом `EnrollmentRequestTask` (тем же, что у сверки), громко. Потока
 * нет — задачи нет (сверка её тоже не заведёт), предупреждение в лог. Отказ
 * модуля задач — ответ реакции (лог); пропущенную задачу чинит сверка
 * `syncStudentTasks`.
 */
export class OpenEnrollmentRequestTaskEr extends ReactionFromDef<
  Def,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenEnrollmentRequestTaskErDef, deps, module);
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
        'Поток заявки не найден — задачи нет',
        { streamId, studentId },
      );
      return ok();
    }
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        ...EnrollmentRequestTask.of(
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
