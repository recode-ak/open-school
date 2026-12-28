import {
  CompleteStreamUcDef,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
  type StreamStudentFact,
  type StudentAr,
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
}
