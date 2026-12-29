import {
  ActivateStreamUcDef,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentMark,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StreamPolisAct } from '../../polis/stream-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamGate } from '../stream-gate';

type Loaded = {
  readonly stream: StreamAr;
  /** Записи потока, чьё действие ещё у polis, — контекст правила. */
  readonly begun: readonly StudentMark[];
};
type Input = ParsedInputOf<typeof ActivateStreamUcDef>;

/**
 * Запуск потока: набор закрывается в polis, затем поток и его студенты меняются
 * одной записью (`StreamPolisAct`). Дело «Запустить поток» закрывает его последний
 * шаг — поэтому замок `tasks`.
 */
export class ActivateStreamUc extends UseCaseFromDef<
  typeof ActivateStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ActivateStreamUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    const marks = await new StreamGate(this.resolve).marks(streamId);
    return ok({ stream, begun: StreamGate.begun(marks) });
  }

  protected async execute(
    _: Input,
    { stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const act = new StreamPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const by = this.subject(caller).uuid;
    const launched = await act.change(
      { action: 'activate', stream, by },
      at,
      uow,
    );
    return launched.ok ? ok({}) : launched;
  }
}
