import {
  CloseOutcomeDueTaskErDef,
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

type Def = typeof CloseOutcomeDueTaskErDef;

/**
 * Задача «Пора поставить итог» уходит по записи студента: итог поставлен —
 * «решено», ушёл (сам или записан платформой) — «отменено». Отказ модуля
 * задач — ответ реакции (лог); остаток закроет сверка.
 */
export class CloseOutcomeDueTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseOutcomeDueTaskErDef, deps, module);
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
        kind: STREAM_TASK_KINDS.outcomeDue,
        key: event.payload.studentId,
        outcome:
          event.name === 'stream.student.completed' ? 'done' : 'cancelled',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
