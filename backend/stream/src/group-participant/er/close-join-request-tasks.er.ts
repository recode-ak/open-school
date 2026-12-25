import {
  CloseJoinRequestTasksErDef,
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

type Def = typeof CloseJoinRequestTasksErDef;

/**
 * Заявка решена — одобрена или отклонена — задача уходит у всех
 * организаторов: `closeTasks` по участнику с исходом «решено». Отказ модуля
 * задач — ответ реакции (лог).
 */
export class CloseJoinRequestTasksEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseJoinRequestTasksErDef, deps, module);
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
        kind: STREAM_TASK_KINDS.groupJoinRequest,
        key: event.payload.participantId,
        outcome: 'done',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
