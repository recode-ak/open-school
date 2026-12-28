import {
  CompleteStreamUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
  type StreamStudentFact,
  type StudentMark,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamGate } from '../stream-gate';

type Loaded = { readonly stream: StreamAr };

type Fetched = {
  /** Факты студентов — контекст правила `studentsSettled`. */
  readonly students: readonly StreamStudentFact[];
  /** Записи потока, чьё действие ещё у polis, — контекст правила. */
  readonly begun: readonly StudentMark[];
  /** Отметки записей до их чтения. */
  readonly seen: readonly StudentMark[];
};

type Input = ParsedInputOf<typeof CompleteStreamUcDef>;

export class CompleteStreamUc extends UseCaseFromDef<
  typeof CompleteStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  private readonly day: SchoolDay;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CompleteStreamUcDef, deps, module);
    this.day = new SchoolDay(deps.schoolZone);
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
      begun: StreamGate.begun(seen),
      seen,
    });
  }

  /**
   * Момент завершения — сейчас, срок удаления темы — начало дня школы через
   * `topicLifetimeDays`: тексты уведомлений называют дату, а не
   * «через N дней», и от смены настройки она не меняется. Запись — внутри
   * прохода: пока читали студентов, мог появиться новый.
   */
  protected async execute(
    _: Input,
    { stream, seen }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    return new StreamGate(this.resolve).change({ stream, seen }, uow, () => {
      const at = this.now();
      const completed = stream.complete(
        this.subject(caller).uuid,
        at,
        this.day.startOfDayAfter(at, this.resolve.topicLifetimeDays),
      );
      if (!completed.ok) return completed;
      uow.register(stream, this.resolve.streams);
      return ok({});
    });
  }
}
