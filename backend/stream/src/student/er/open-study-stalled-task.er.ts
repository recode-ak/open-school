import {
  OpenStudyStalledTaskErDef,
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

type Def = typeof OpenStudyStalledTaskErDef;

/**
 * Обход сообщил студенту о простое — дело «Учёба стоит» ему самому:
 * `openTasks` с конвертом `StudentIdleTasks.stalled` (тем же, что у сверки),
 * громко. Отказ модуля задач — ответ реакции (лог); пропущенное дело чинит
 * сверка `syncStudentTasks` тихо.
 */
export class OpenStudyStalledTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenStudyStalledTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { studentId, userId, streamId } = event.payload;
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.studyStalled,
        ...StudentIdleTasks.stalled({ studentId, userId, streamId }),
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
