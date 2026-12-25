import {
  CloseCompletableTaskErDef,
  STREAM_TASK_KINDS,
  StreamMembersDqs,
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
 * Задача «поток можно завершить» уходит по потоку: завершён — «решено» всегда;
 * заявка в идущий поток или возврат студента — «отменено», только если поток
 * больше нельзя завершить (`StreamMembersDqs.completable` по своим
 * репозиториям): повтор или опоздание события живую задачу не закрывают.
 * Отказ модуля задач — ответ реакции (лог); остаток закроет сверка.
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
    const done = event.name === 'stream.stream.completed';
    const { streamId } = event.payload;
    if (!done && (await this.stillCompletable(streamId))) return ok();
    const res = await this.call(
      CloseTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.completable,
        key: streamId,
        outcome: done ? 'done' : 'cancelled',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }

  /** Поток всё ещё можно завершить; потока нет — нельзя. */
  private async stillCompletable(streamId: string): Promise<boolean> {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return false;
    const students = await this.resolve.students.findByStream(streamId);
    return new StreamMembersDqs(stream, students).completable();
  }
}
