import { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import { GetPolisUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
import {
  SchoolDay,
  STREAM_POLIS_REFUSALS,
  type StreamAr,
  StreamErrors,
  StreamFinishDcs,
  StreamPolisActs,
  StreamPolisName,
  type StreamPolisPlan,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  CoreErrors,
  type DomainError,
  type ErrorOf,
  err,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { ServiceUnavailable, type UnitOfWork } from 'dmg-core/app';
import { StreamGate } from '../stream/stream-gate';
import { ActPolis } from './act-polis';
import { DerivedPolisIds } from './derived-polis-ids';
import { RetryLog } from './retry-log';
import type {
  CreatedStream,
  StreamActOutcome,
  StreamChange,
  StreamPolisActPort,
  StreamPolisError,
  StreamStepsSource,
} from './stream-polis-act.types';
import type { StepsOutcome } from './stream-polis-steps.types';
import { UnknownRefusal } from './unknown-refusal';

/**
 * Действие потока, которое записывают и школа, и polis (D-OS-28): прочитать
 * полис → зафиксировать «начато» → шаги polis → школьная половина. Отказ до
 * решающего шага снимает «начато»; всё прочее, и незнакомый отказ тоже,
 * дописывает разбор (`finishPolisSteps`): действие в polis уже состоялось или
 * это неизвестно.
 *
 * @see ./stream-polis-act.test.ts
 */
export class StreamPolisAct {
  private readonly polis: ActPolis<(typeof STREAM_POLIS_REFUSALS)[number]>;
  private readonly day: SchoolDay;

  constructor(private readonly port: StreamPolisActPort) {
    this.polis = new ActPolis(port, STREAM_POLIS_REFUSALS);
    this.day = new SchoolDay(port.deps.schoolZone);
  }

  /**
   * Может ли человек завести поток: полис внутри полиса школы основывает его
   * организатор. Спрашивается до «начато» — номер не потрачен.
   */
  async admits(
    personId: string,
  ): Promise<
    Result<void, CoreError | ReturnType<typeof StreamErrors.NOT_ORGANIZER.make>>
  > {
    const { id: polisId } = this.port.deps.polis;
    const organizers = await this.polis.organizers(polisId);
    if (!organizers.ok) {
      return err(this.polis.unopened(organizers.error, { polisId }));
    }
    return organizers.value.has(personId)
      ? ok()
      : StreamErrors.NOT_ORGANIZER.err();
  }

  /**
   * Записывает новый поток «начатым» вместе с его номером и заводит в polis.
   * Пока ждали `admits`, название мог занять другой поток — тогда отказ, и
   * polis о потоке не узнаёт.
   */
  async create(
    { stream, numerator, moduleTitle }: CreatedStream,
    uow: UnitOfWork,
  ): Promise<
    Result<void, StreamPolisError | ErrorOf<typeof StreamErrors.TITLE_TAKEN>>
  > {
    const { deps } = this.port;
    const own = this.port.createUow();
    const begun = await new StreamGate(deps).claimTitle(stream, own, () => {
      stream.noteCall(this.polis.now());
      // Нумератор первым: второй из двух одновременных менторов получает
      // конфликт версии до записи потока — потока нет, номер не выдан дважды
      own.register(numerator, deps.streamNumerators);
      own.register(stream, deps.streams);
      return ok();
    });
    if (!begun.ok) return begun;
    return this.perform(stream, { moduleTitle }, uow);
  }

  /** Запускает или завершает поток от имени `by` моментом `at`. */
  async change<K extends 'activate' | 'complete'>(
    change: StreamChange<K>,
    at: Timestamp,
    uow: UnitOfWork,
  ) {
    const { stream, settled } = change;
    const streamId = stream.uuid;
    const organizers = await this.organizers(stream);
    if (!organizers.ok) {
      return err(this.polis.unopened(organizers.error, { streamId }));
    }
    const begun = await this.begin(change, at);
    if (!begun.ok) return begun;
    const students = settled?.students ?? [];
    const source = { organizers: organizers.value, students };
    return this.perform(stream, source, uow);
  }

  /** Кто ведёт полис потока; отказ — как его дал polis. */
  organizers(
    stream: StreamAr,
  ): Promise<Result<ReadonlySet<string>, DomainError>> {
    return this.polis.organizers(this.ids(stream).polisId);
  }

  /** Что нужно шагам уже начатого действия; отказ — как его дали. */
  async source(
    stream: StreamAr,
  ): Promise<Result<StreamStepsSource, DomainError>> {
    const action = stream.begun()?.action;
    if (action === 'create') {
      const input = { moduleId: stream.moduleId() };
      const module = await this.polis.call(GetModuleTitleUcDef, input);
      return module.ok ? ok({ moduleTitle: module.value.title }) : module;
    }
    const organizers = await this.organizers(stream);
    if (!organizers.ok) return organizers;
    const students =
      action === 'complete'
        ? await this.port.deps.students.findByStream(stream.uuid)
        : [];
    return ok({ organizers: organizers.value, students });
  }

  /** Записано ли начатое в polis; отказ — полис не прочитан. */
  async isRecorded(stream: StreamAr): Promise<Result<boolean, DomainError>> {
    const { polisId } = this.ids(stream);
    const polis = await this.polis.call(GetPolisUcDef, { polisId });
    if (polis.ok) return ok(StreamPolisActs.isRecorded(stream, polis.value));
    const code = UnknownRefusal.codeOf(polis.error);
    return code === PolisErrors.NOT_FOUND.code ? ok(false) : polis;
  }

  /** Шаги уже начатого действия; сделаны — школьная половина записана. */
  repeat(
    stream: StreamAr,
    source: StreamStepsSource,
    uow: UnitOfWork,
  ): Promise<StreamActOutcome> {
    const run = this.polis.perform(this.plan(stream, source));
    return this.advance(stream, run, uow);
  }

  /** То же, когда решающий шаг уже записан: остаются шаги после него. */
  resume(
    stream: StreamAr,
    source: StreamStepsSource,
    uow: UnitOfWork,
  ): Promise<StreamActOutcome> {
    const run = this.polis.resume(this.plan(stream, source));
    return this.advance(stream, run, uow);
  }

  /** Шаги пройдены — записывается школьная половина. */
  private async advance(
    stream: StreamAr,
    run: Promise<StepsOutcome>,
    uow: UnitOfWork,
  ): Promise<StreamActOutcome> {
    const outcome = await run;
    if (outcome.kind !== 'done') return outcome;
    const finished = await this.finish(stream, uow);
    if (finished.ok) return outcome;
    return { kind: 'unfinished', error: finished.error };
  }

  /** Причина отказа словами — нажавшему, который ответа не видел. */
  reason(error: DomainError): string {
    return this.polis.reason(error);
  }

  /**
   * polis отказал до решающего шага — действия не было; `reason` — сообщить об
   * этом нажавшему.
   */
  cancel(
    stream: StreamAr,
    reason?: string,
  ): Promise<Result<unknown, CoreError>> {
    const uow = this.port.createUow();
    stream.cancelBegun(this.polis.now(), reason);
    uow.register(stream, this.port.deps.streams);
    return uow.commit();
  }

  /**
   * «Начато» — внутри прохода. Запуску состав записей безразличен: он возьмёт
   * всех, кто успел записаться, — поэтому отметки по умолчанию свежие.
   */
  private async begin<K extends 'activate' | 'complete'>(
    { action, stream, by, settled }: StreamChange<K>,
    at: Timestamp,
  ) {
    const { deps } = this.port;
    const gate = new StreamGate(deps);
    const seen = settled?.seen ?? (await gate.marks(stream.uuid));
    const uow = this.port.createUow();
    return gate.change({ stream, seen }, uow, () => {
      const begun = stream.begin(action, by, at);
      if (!begun.ok) return begun;
      // Срок разбора идёт от вызова, а не от нажатия
      stream.noteCall(this.polis.now());
      uow.register(stream, deps.streams);
      return ok();
    });
  }

  private async perform(
    stream: StreamAr,
    source: StreamStepsSource,
    uow: UnitOfWork,
  ): Promise<Result<void, StreamPolisError>> {
    const { streams, app } = this.port.deps;
    const begun = stream.begun();
    const outcome = await this.repeat(stream, source, uow);
    if (outcome.kind === 'done') return ok();
    // Ждать polis операция может дольше срока разбора: доведённое им — успех
    if (await this.polis.isDone(streams, stream.uuid, begun)) return ok();
    const meta = { streamId: stream.uuid };
    switch (outcome.kind) {
      case 'silent':
        return StreamErrors.POLIS_SILENT.err();
      case 'unfinished':
        new RetryLog(app.logger, this.port.op.ref.name, {
          meta,
          at: begun?.at,
        }).unwritten(outcome.error);
        return StreamErrors.POLIS_SILENT.err();
      case 'refused': {
        if (UnknownRefusal.is(outcome.error)) {
          return StreamErrors.POLIS_SILENT.err();
        }
        if (outcome.isDecided) return err(this.polis.failed(outcome, meta));
        const cancelled = await this.cancel(stream);
        // Поток тем временем изменился: снимет «начато» разбор, он и расскажет
        if (!cancelled.ok) return StreamErrors.POLIS_SILENT.err();
        return err(this.polis.shown(outcome, meta));
      }
    }
  }

  /** Школьная половина; не записалась — «начато» остаётся разбору. */
  private async finish(
    stream: StreamAr,
    uow: UnitOfWork,
  ): Promise<Result<void, DomainError>> {
    const { deps } = this.port;
    const gate = new StreamGate(deps);
    try {
      const seen = await gate.marks(stream.uuid);
      const students =
        stream.begun()?.action === 'activate'
          ? await deps.students.findByStream(stream.uuid)
          : [];
      return await gate.change({ stream, seen }, uow, () => {
        const changed = new StreamFinishDcs(stream, students).finish(
          this.removeAt(stream),
        );
        // Студенты раньше потока: сбой посреди записи оставит его начатым, и
        // разбор допишет остальных
        for (const student of changed) uow.register(student, deps.students);
        uow.register(stream, deps.streams);
        return ok();
      });
    } catch (error) {
      if (!(error instanceof ServiceUnavailable)) throw error;
      const { service } = error;
      return CoreErrors.SERVICE_UNAVAILABLE.err({ service });
    }
  }

  /**
   * Когда завершённому потоку удалят тему — начало дня школы: тексты называют
   * дату, а не «через N дней», и от смены настройки она не меняется.
   */
  private removeAt(stream: StreamAr): Timestamp {
    const at = stream.begun()?.at ?? this.polis.now();
    return this.day.startOfDayAfter(at, this.port.deps.topicLifetimeDays);
  }

  private plan(stream: StreamAr, source: StreamStepsSource): StreamPolisPlan {
    const { students = [], organizers = new Set(), moduleTitle = '' } = source;
    const { namePrefix } = this.port.deps.polis;
    const number = stream.number() ?? 0;
    const name = new StreamPolisName(namePrefix, moduleTitle, number).text();
    const ids = this.ids(stream);
    const plan = new StreamPolisActs({ ids, name, students, organizers }).of(
      stream,
    );
    if (plan !== undefined) return plan;
    // Недостижимо: шаги делают только у начатого потока
    throw new Error(`Поток ${stream.uuid}: ничего не начато`);
  }

  private ids(stream: StreamAr): DerivedPolisIds {
    return new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
  }
}
