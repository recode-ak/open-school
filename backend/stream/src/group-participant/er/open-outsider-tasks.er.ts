import {
  OpenOutsiderTasksErDef,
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

type Def = typeof OpenOutsiderTasksErDef;

/**
 * Вошёл участник без основания — задача в «Моих задачах» каждого организатора
 * школы: `openTasks` с ключом-участником и `refs` для карточки. Отказ модуля
 * задач — ответ реакции (лог); пропущенную задачу чинит сверка.
 */
export class OpenOutsiderTasksEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenOutsiderTasksErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { participantId, userId } = event.payload;
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.groupOutsider,
        key: participantId,
        refs: { participantId, userId },
        executorIds: [...this.resolve.school.organizerIds()],
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
