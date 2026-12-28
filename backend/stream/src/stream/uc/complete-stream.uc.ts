import {
  CompleteStreamUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
  type StreamStudentFact,
  type StudentAr,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = { readonly stream: StreamAr };

type Fetched = {
  /** Факты студентов — контекст правила `studentsSettled`. */
  readonly students: readonly StreamStudentFact[];
  /** Записи потока, чьё действие ещё у polis, — контекст правила. */
  readonly begun: readonly StudentAr[];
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
    const students = await this.resolve.students.findByStream(streamId);
    const begun = (await this.resolve.students.findBegun()).filter((it) =>
      it.belongsToStream(streamId),
    );
    return ok({
      students: new StreamMembersDqs(stream, students).facts(),
      begun,
    });
  }

  /**
   * Момент завершения — сейчас, срок удаления темы — начало дня школы через
   * `topicLifetimeDays`: тексты уведомлений называют дату, а не
   * «через N дней», и от смены настройки она не меняется.
   */
  protected async execute(
    _: Input,
    { stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const at = this.now();
    const completed = stream.complete(
      this.subject(caller).uuid,
      at,
      this.day.startOfDayAfter(at, this.resolve.topicLifetimeDays),
    );
    if (!completed.ok) return completed;
    uow.register(stream, this.resolve.streams);
    return ok({});
  }
}
