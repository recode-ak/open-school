import {
  SchoolDay,
  STREAM_TASK_KINDS,
  StartDueTask,
  type StreamModuleDef,
  SyncStartDueTaskErDef,
} from '@o-scl/domain/stream';
import { CloseTasksUcDef, OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof SyncStartDueTaskErDef;

/**
 * Старт перенесён — задача «пора запустить» по новому старту
 * (`StreamAr.isStartDue`): пора — `openTasks` тихо (дату правил человек сам,
 * задача с новым временем — в «Моих задачах»), не пора — `closeTasks`
 * «отменено»; в новый день старта его громко откроет задание. Потока нет —
 * ничего (предупреждение в лог). Отказ модуля задач — ответ реакции;
 * остаток сверит сверка.
 */
export class SyncStartDueTaskEr extends ReactionFromDef<Def, StreamDeps> {
  private readonly day: SchoolDay;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStartDueTaskErDef, deps, module);
    this.day = new SchoolDay(deps.schoolZone);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { streamId } = event.payload;
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) {
      this.resolve.app.logger.warn(
        this.def.name,
        'Поток не найден — задача не сверяется',
        { streamId },
      );
      return ok();
    }
    const kind = STREAM_TASK_KINDS.startDue;
    const res = stream.isStartDue(this.day, this.now())
      ? await this.call(
          OpenTasksUcDef,
          {
            kind,
            ...StartDueTask.of({ streamId }, stream.mentorId()),
            quiet: true,
          },
          caller,
          trace,
        )
      : await this.call(
          CloseTasksUcDef,
          { kind, key: streamId, outcome: 'cancelled' },
          caller,
          trace,
        );
    return res.ok ? ok() : res;
  }
}
