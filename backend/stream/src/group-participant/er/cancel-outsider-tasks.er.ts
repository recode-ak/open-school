import {
  CancelOutsiderTasksErDef,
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
import { GroupParticipantId } from '../group-participant-id';

type Def = typeof CancelOutsiderTasksErDef;

/**
 * Участник без основания вышел или зачислен — задача уходит у всех организаторов:
 * `closeTasks` с исходом «снято». Ключ задачи — id участника, он выводится из
 * `userId` (у событий студента id участника нет) так же, как в
 * `AcceptOutsiderLeaveUc`. Основания не проверяем: зачисление всегда даёт
 * основание «учится», выход снимает вход; повтор закрытия ничего не меняет.
 * Отказ модуля задач — ответ реакции (лог), задачу закроет сверка.
 */
export class CancelOutsiderTasksEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CancelOutsiderTasksErDef, deps, module);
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
        kind: STREAM_TASK_KINDS.groupOutsider,
        key: GroupParticipantId.of(this.resolve.schoolId, event.payload.userId),
        outcome: 'cancelled',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
