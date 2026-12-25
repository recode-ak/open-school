import {
  CloseReturnRequestTaskErDef,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof CloseReturnRequestTaskErDef;

/**
 * Человека вернули в поток или отклонили его просьбу вернуться — задача уходит
 * у ментора: `closeTasks` по записи ушедшего с исходом «решено». Возврат без
 * ждавшей просьбы закрывает несуществующую задачу — модуль задач отвечает
 * успехом. Отказ модуля задач — ответ реакции (лог).
 */
export class CloseReturnRequestTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseReturnRequestTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const res = await this.call(
      CloseTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.returnRequest,
        key: event.payload.studentId,
        outcome: 'done',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
