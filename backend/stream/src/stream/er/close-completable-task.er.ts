import {
  CloseCompletableTaskErDef,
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

type Def = typeof CloseCompletableTaskErDef;

/**
 * Дело «поток можно завершить» уходит по потоку: завершён — «решено»; заявка
 * в идущий поток или возврат студента — «отменено». Отказ модуля задач —
 * ответ реакции (лог); остаток закроет сверка.
 */
export class CloseCompletableTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseCompletableTaskErDef, deps, module);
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
        kind: STREAM_TASK_KINDS.completable,
        key: event.payload.streamId,
        outcome:
          event.name === 'stream.stream.completed' ? 'done' : 'cancelled',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
