import {
  CloseAppTaskUcDef,
  ListTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  CompleteStreamUcDef,
  type StreamAr,
  StreamErrors,
  StreamHoldsDqs,
  StreamMembersDqs,
  type StreamModuleDef,
  type StreamStudentFact,
  type StudentAr,
  type StudentMark,
} from '@o-scl/domain/stream';
import {
  type Caller,
  type CoreError,
  CoreErrors,
  type DomainError,
  type ErrorOf,
  err,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { StreamPolisAct } from '../../polis/stream-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamGate } from '../stream-gate';

type Loaded = { readonly stream: StreamAr };

type Fetched = {
  /** Факты студентов — контекст правила `studentsSettled`. */
  readonly students: readonly StreamStudentFact[];
  /** Сами записи: их исходы — слова завершённого проекта в polis. */
  readonly records: readonly StudentAr[];
  /** Записи потока, чьё действие ещё у polis, — контекст правила. */
  readonly begun: readonly StudentMark[];
  /** Отметки записей до их чтения. */
  readonly seen: readonly StudentMark[];
};

type Input = ParsedInputOf<typeof CompleteStreamUcDef>;

/**
 * Завершение потока вместе с его проектом в polis (`StreamPolisAct`): слова
 * проекта — по исходам студентов, поэтому изменись хоть одна запись после
 * чтения — завершение отказывает.
 *
 * Открытое дело держит проект, поэтому своё последнее — «Завершить поток» и
 * дела с вышедшим сроком — школа закрывает заранее, под замком `tasks`: сверка,
 * идущая рядом, вернула бы их.
 *
 * @see ./complete-stream.uc.test.ts
 */
export class CompleteStreamUc extends UseCaseFromDef<
  typeof CompleteStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CompleteStreamUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    return stream
      ? ok({ stream })
      : err(StreamErrors.NOT_FOUND.make({ streamId }));
  }

  /** Студенты — свой репозиторий, не чужой модуль: спрашиваем после права. */
  protected override async fetch({ streamId }: Input, { stream }: Loaded) {
    const seen = await new StreamGate(this.resolve).marks(streamId);
    const students = await this.resolve.students.findByStream(streamId);
    return ok({
      students: new StreamMembersDqs(stream, students).facts(),
      records: students,
      begun: StreamGate.begun(seen),
      seen,
    });
  }

  protected async execute(
    _: Input,
    { stream, records: students, seen }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const cleared = await this.clear(stream.uuid, at, caller, trace);
    if (!cleared.ok) return cleared;
    const act = new StreamPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const by = this.subject(caller).uuid;
    const settled = { students, seen };
    const completed = await act.change(
      { action: 'complete', stream, by, settled },
      at,
      uow,
    );
    return completed.ok ? ok({}) : completed;
  }

  /**
   * Закрывает последние дела потока. Держит его что-то ещё — не трогает ничего:
   * завершить не выйдет. Держат одни отзывы — отказ о них, иначе что именно
   * мешает, скажет сам polis: внутри бывают и дела, которых школа не открывала.
   */
  private async clear(
    streamId: string,
    at: Timestamp,
    caller: Caller<StreamUser>,
    trace: Trace,
  ): Promise<
    Result<void, CoreError | ErrorOf<typeof StreamErrors.REVIEWS_OPEN>>
  > {
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const tasks = await this.call(ListTasksUcDef, { polisId }, caller, trace);
    if (!tasks.ok) return this.silent(tasks.error);
    const holds = new StreamHoldsDqs(tasks.value, at);
    if (holds.isHeld()) {
      return holds.reviews() ? StreamErrors.REVIEWS_OPEN.err() : ok();
    }
    for (const task of holds.closing()) {
      const closed = await this.call(CloseAppTaskUcDef, task, caller, trace);
      if (!closed.ok) return this.silent(closed.error);
    }
    return ok();
  }

  /** Человеку причина одна — «не отвечает»; настоящая, если другая, — в журнал. */
  private silent({ code }: DomainError) {
    if (code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
      const text = 'polis отказал в делах потока — завершить не вышло';
      this.resolve.app.logger.error(this.def.name, text, { code });
    }
    return err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }));
  }
}
