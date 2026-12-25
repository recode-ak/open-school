import {
  OpenStudentIdleTaskErDef,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
  StudentIdleTasks,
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

type Def = typeof OpenStudentIdleTaskErDef;

/**
 * Обход сообщил ментору о простое студента — задача «не занимается» ментору
 * потока: `openTasks` с конвертом `StudentIdleTasks.idle` (тем же, что у
 * сверки), громко (`quiet` события — тихо); повтор в срок «Напомнить позже» —
 * новая задача после закрытой.
 * Потока нет — задачи нет (сверка её тоже не заведёт), предупреждение в лог.
 * Отказ модуля задач — ответ реакции (лог).
 */
export class OpenStudentIdleTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenStudentIdleTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { studentId, userId, streamId, quiet } = event.payload;
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) {
      this.resolve.app.logger.warn(
        this.def.name,
        'Поток записи не найден — задачи нет',
        { streamId, studentId },
      );
      return ok();
    }
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.studentIdle,
        ...StudentIdleTasks.idle(
          { studentId, userId, streamId },
          stream.mentorId(),
        ),
        ...(quiet ? { quiet } : {}),
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
