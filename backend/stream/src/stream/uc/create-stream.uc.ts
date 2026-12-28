import {
  type ContentSnapshot,
  GetModuleSnapshotUcDef,
  GetModuleTitleUcDef,
} from '@o-scl/domain/course/contract';
import {
  CreateStreamUcDef,
  StreamAr,
  type StreamMark,
  type StreamModuleDef,
  type StreamNumeratorAr,
} from '@o-scl/domain/stream';
import { type Caller, ok, type Timestamp } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StreamPolisAct } from '../../polis/stream-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamNumeratorSource } from '../../stream-numerator/stream-numerator.source';
import { StreamGate } from '../stream-gate';

type Input = ParsedInputOf<typeof CreateStreamUcDef>;

/**
 * Добытое после права: снимок контента модуля и запись нумератора школы —
 * номер выдаётся в той же единице работы, что и поток.
 */
type Fetched = {
  readonly contentSnapshot: ContentSnapshot;
  /** Им назван полис потока. */
  readonly moduleTitle: string;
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
 * поток. Полис и проект потока заводит `StreamPolisAct`. Старт приходит моментом UTC: дату и время по зоне школы переводит экран.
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
    const module = await this.call(
      GetModuleTitleUcDef,
      { moduleId },
      caller,
      trace,
    );
    if (!module.ok) return module;
    const numerator = await new StreamNumeratorSource(this.resolve).load(
      this.now(),
    );
    if (!numerator.ok) return numerator;
    const others = await new StreamGate(this.resolve).others(
      this.resolve.schoolId,
    );
    return ok({
      contentSnapshot: snapshot.value,
      moduleTitle: module.value.title,
      numerator: numerator.value,
      others,
    });
  }

  /** Номер расходуется вместе с «начато»: отказ polis его не возвращает. */
  protected async execute(
    input: Input,
    { contentSnapshot, moduleTitle, numerator, now }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const mentorId = this.subject(caller).uuid;
    const act = new StreamPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const admitted = await act.admits(mentorId);
    if (!admitted.ok) return admitted;
    const issued = numerator.issue(this.resolve.streamNumberBase, now);
    if (!issued.ok) return issued;
    const created = StreamAr.createBegun(
      {
        ...input,
        uuid: crypto.randomUUID(),
        number: issued.value,
        schoolId: this.resolve.schoolId,
        mentorId,
        contentSnapshot,
      },
      now,
    );
    if (!created.ok) return created;
    const { value: stream } = created;
    const performed = await act.create({ stream, numerator, moduleTitle }, uow);
    return performed.ok ? ok({ streamId: stream.uuid }) : performed;
  }
}
