import {
  type ContentSnapshot,
  GetModuleSnapshotUcDef,
} from '@o-scl/domain/course/contract';
import {
  CreateStreamUcDef,
  StreamAr,
  type StreamMark,
  type StreamModuleDef,
  type StreamNumeratorAr,
  StreamRecord,
} from '@o-scl/domain/stream';
import { type Caller, ok, type Timestamp } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamNumeratorSource } from '../../stream-numerator/stream-numerator.source';

type Input = ParsedInputOf<typeof CreateStreamUcDef>;

/**
 * Добытое после права: снимок контента модуля и запись нумератора школы —
 * номер выдаётся в той же единице работы, что и поток.
 */
type Fetched = {
  readonly contentSnapshot: ContentSnapshot;
  readonly numerator: StreamNumeratorAr;
  /** Потоки школы — контекст правила `titleFree`. */
  readonly others: readonly StreamMark[];
};

/** Контекст правил: момент старта и «сейчас», желаемое название. */
type Loaded = {
  readonly title: string;
  readonly startDate: Timestamp;
  readonly now: Timestamp;
};

/**
 * Создание потока. Ментор — субъект вызова, школа — из настроек приложения;
 * снимок контента берётся у модуля курсов после проверки права (D-58), там же
 * загружается нумератор школы: номер выдаётся в той же единице работы, что и
 * поток. Старт приходит моментом UTC: дату и время по зоне школы переводит экран.
 */
export class CreateStreamUc extends UseCaseFromDef<
  typeof CreateStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CreateStreamUcDef, deps, module);
  }

  protected async load({ title, startDate }: Input) {
    return ok({ title, startDate, now: this.now() });
  }

  protected override async fetch(
    { moduleId }: Input,
    _loaded: Loaded,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const snapshot = await this.call(
      GetModuleSnapshotUcDef,
      { moduleId },
      caller,
      trace,
    );
    if (!snapshot.ok) return snapshot;
    const numerator = await new StreamNumeratorSource(this.resolve).load(
      this.now(),
    );
    if (!numerator.ok) return numerator;
    const streams = await this.resolve.streams.findAll({
      schoolId: this.resolve.schoolId,
    });
    return ok({
      contentSnapshot: snapshot.value,
      numerator: numerator.value,
      others: streams.map((it) => StreamRecord.mark(it.view())),
    });
  }

  protected async execute(
    input: Input,
    { contentSnapshot, numerator }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const issued = numerator.issue(this.resolve.streamNumberBase, this.now());
    if (!issued.ok) return issued;
    const created = StreamAr.create(
      {
        ...input,
        uuid: crypto.randomUUID(),
        number: issued.value,
        schoolId: this.resolve.schoolId,
        mentorId: this.subject(caller).uuid,
        contentSnapshot,
      },
      this.now(),
    );
    if (!created.ok) return created;
    // Нумератор первым: второй из двух одновременных менторов получает
    // конфликт версии до записи потока — потока нет, номер не выдан дважды
    uow.register(numerator, this.resolve.streamNumerators);
    uow.register(created.value, this.resolve.streams);
    return ok({ streamId: created.value.uuid });
  }
}
