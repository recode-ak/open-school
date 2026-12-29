import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  OpenCompletableTaskErDef,
  STREAM_TASK_KINDS,
  STUDY_LESSON,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { err, ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import { CompletableTasks } from '../../app-tasks/completable-tasks';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

type Def = typeof OpenCompletableTaskErDef;

/** Эти поток не держат: их закрытие ничего не меняет. */
const IDLE_KINDS: readonly string[] = [
  STREAM_TASK_KINDS.completable,
  STUDY_LESSON,
];

/**
 * Весть polis о закрытой задаче полиса идущего потока → «Завершить поток», если
 * держало только она. Весть приходит и о задачах людей: они держат так же.
 * Очередь `tasks` — общая со сверкой и командами.
 *
 * @see ./open-completable-task.er.test.ts
 */
export class OpenCompletableTaskEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(OpenCompletableTaskErDef, deps, module);
  }

  override handleUnclaimed(event: ReactionEnvelopeOf<Def>) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handleUnclaimed(event),
    );
  }

  protected async react(
    { payload }: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { kind, polisId } = payload;
    if (kind !== undefined && IDLE_KINDS.includes(kind)) return ok();
    const { resolve: deps } = this;
    const running = await deps.streams.findAll({ status: 'active' });
    const streams = running.filter(
      ({ uuid }) =>
        new DerivedPolisIds(deps.polis.id, uuid).polisId === polisId,
    );
    const port = { op: this, deps, trace };
    const waiting = await new CompletableTasks(port).of(streams);
    if (!waiting.ok) return waiting;
    const { tasks, unread } = waiting.value;
    const [silent] = unread;
    if (silent) return err(silent.error);
    for (const task of tasks) {
      const res = await this.call(OpenAppTaskUcDef, task, caller, trace);
      if (!res.ok) return res;
    }
    return ok();
  }
}
