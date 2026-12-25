import {
  CompletableTask,
  OpenCompletableTaskErDef,
  STREAM_TASK_KINDS,
  StreamMembersDqs,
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

type Def = typeof OpenCompletableTaskErDef;

/**
 * Последний мешавший решён — поток проверяется (`StreamMembersDqs.completable`:
 * идёт, была хоть одна запись студента, никто не мешает): можно — задача «можно
 * завершить» ментору громко (`openTasks`, конверт `CompletableTask`), нельзя
 * или потока нет — ничего. Поток и записи — свои репозитории. Отказ модуля
 * задач — ответ реакции (лог); остаток заведёт сверка.
 */
export class OpenCompletableTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenCompletableTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { streamId } = event.payload;
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return ok();
    const students = await this.resolve.students.findByStream(streamId);
    if (!new StreamMembersDqs(stream, students).completable()) return ok();
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: STREAM_TASK_KINDS.completable,
        ...CompletableTask.of({ streamId }, stream.mentorId()),
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
