import {
  CloseStartDueTaskErDef,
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

type Def = typeof CloseStartDueTaskErDef;

/**
 * Поток запущен — задача «пора запустить» этого потока закрывается как
 * решённая. Отказ модуля задач — ответ реакции (лог); остаток закроет сверка.
 */
export class CloseStartDueTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseStartDueTaskErDef, deps, module);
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
        kind: STREAM_TASK_KINDS.startDue,
        key: event.payload.streamId,
        outcome: 'done',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
