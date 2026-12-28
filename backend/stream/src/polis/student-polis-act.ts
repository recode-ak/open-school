import {
  GetParticipantsUcDef,
  GetPolisUcDef,
  PolisErrors,
} from '@o-scl/domain/polis/contract';
import {
  STUDENT_POLIS_REFUSALS,
  type StreamAr,
  type StudentAr,
  StudentErrors,
  StudentFinishDcs,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  CoreErrors,
  type DomainError,
  err,
  ok,
  type Result,
  SystemCaller,
  type Timestamp,
} from 'dmg-core';
import { StreamGate } from '../stream/stream-gate';
import { DerivedPolisIds } from './derived-polis-ids';
import { StreamPolisSteps } from './stream-polis-steps';
import type {
  CallPolis,
  StepsOutcome,
  StudentPolisError,
} from './stream-polis-steps.types';
import type {
  BeginOptions,
  BegunAct,
  StudentPolisActPort,
} from './student-polis-act.types';

/** Отказы, которые уходят человеку как есть. */
const SHOWN: ReadonlySet<string> = new Set([
  ...STUDENT_POLIS_REFUSALS.map(({ code }) => code),
  CoreErrors.ACCESS_DENIED.code,
  CoreErrors.SERVICE_UNAVAILABLE.code,
  CoreErrors.VERSION_CONFLICT.code,
]);

/**
 * Действие студента, которое записывают и школа, и polis (D-OS-28): прочитать
 * полис → зафиксировать «начато» → шаги polis → школьная половина. Отказ
 * снимает «начато», молчание оставляет его разбору (`finishPolisSteps`).
 *
 * @see ./student-polis-act.test.ts
 */
export class StudentPolisAct {
  constructor(private readonly port: StudentPolisActPort) {}

  /**
   * Полис потока — до «начато»: не ответил — ничего не записано. Полиса ещё
   * нет — тоже «сейчас недоступно»: его заведёт сверка потоков.
   */
  async open(stream: StreamAr): Promise<Result<StudentPolisSteps, CoreError>> {
    const read = await this.read(stream);
    return read.ok ? read : err(this.unopened(read.error, stream));
  }

  /** Полис потока; отказ — как его дал polis. */
  async read(
    stream: StreamAr,
  ): Promise<Result<StudentPolisSteps, DomainError>> {
    const ids = new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
    const res = await this.call(GetPolisUcDef, { polisId: ids.polisId });
    if (!res.ok) return res;
    const leading = res.value.members.filter(
      (it) => it.organizerSince !== undefined,
    );
    return ok(
      new StudentPolisSteps({
        ids,
        organizers: new Set(leading.map((it) => it.person.personId)),
      }),
    );
  }

  /** Id нового периода участия записи — тот же, что посчитает её половина. */
  periodId(
    stream: StreamAr,
    studentId: string,
    came: 'self' | 'accepted',
    from: number,
  ): string {
    const ids = new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
    return ids.periodId(studentId, { from, came });
  }

  /**
   * Фиксирует «начато», проходит шаги и завершает запись; фиксирует
   * завершённую сама операция — своей единицей работы, вместе с событиями.
   */
  async perform<E extends DomainError = never>(
    act: BegunAct,
    options: BeginOptions<E> = {},
  ): Promise<Result<void, E | StudentPolisError>> {
    const begun = await this.begin(act, options);
    if (!begun.ok) return begun;
    // Пока запись начата, поток прежним и останется: завершают по нему
    const outcome = await this.repeat({ ...act, stream: begun.value });
    if (outcome.kind === 'done') return ok();
    if (outcome.kind === 'silent') return StudentErrors.POLIS_SILENT.err();
    const cancelled = await this.cancel(act.student);
    if (!cancelled.ok) return cancelled;
    return err(this.shown(outcome, act.student));
  }

  /** «Начато» — по потоку, какой он сейчас: полис читали, а он мог смениться. */
  private begin<E extends DomainError>(
    { stream, student }: BegunAct,
    { admit, attempt }: BeginOptions<E>,
  ): Promise<Result<StreamAr, E | CoreError>> {
    const { deps } = this.port;
    const uow = this.port.createUow();
    return new StreamGate(deps).enter(stream.uuid, uow, (now, marks) => {
      const admitted = admit?.(now, marks) ?? ok();
      if (!admitted.ok) return admitted;
      // Срок разбора идёт от вызова, а не от нажатия
      student.noteCall(this.now());
      if (attempt) uow.register(attempt, deps.attempts);
      uow.register(student, deps.students);
      return ok(now);
    });
  }

  /** Шаги уже начатого действия; сделаны — запись завершена, не сохранена. */
  async repeat({ stream, student, polis }: BegunAct): Promise<StepsOutcome> {
    const steps = polis.of(student);
    const outcome = await new StreamPolisSteps(this.call).perform(
      steps,
      this.port.caller,
    );
    if (outcome.kind === 'done') this.finish({ stream, student });
    return outcome;
  }

  /** Записано ли начатое в polis; отказ — участников он не отдал. */
  async isRecorded({
    stream,
    student,
    polis,
  }: BegunAct): Promise<Result<boolean, DomainError>> {
    const { polisId } = new DerivedPolisIds(
      this.port.deps.polis.id,
      stream.uuid,
    );
    const res = await this.call(GetParticipantsUcDef, { polisId });
    if (!res.ok) return res;
    return ok(polis.isRecorded(student, res.value.participants));
  }

  /** Записано в polis — завершить начатое; сохраняет запись вызвавший. */
  finish({ stream, student }: Pick<BegunAct, 'stream' | 'student'>): void {
    new StudentFinishDcs(stream, student).finish();
  }

  /** polis отказал — действия не было. */
  async cancel(student: StudentAr): Promise<Result<unknown, CoreError>> {
    const uow = this.port.createUow();
    student.cancelBegun(this.now());
    uow.register(student, this.port.deps.students);
    return uow.commit();
  }

  /** Как `this.call` операции: от её имени, с её следом и человеком. */
  private readonly call: CallPolis = (def, input, by = this.port.caller) => {
    const { op, deps, trace } = this.port;
    const caller = new SystemCaller(op.ref, by.person());
    return deps.facades.call(def, input, caller, trace);
  };

  private now(): Timestamp {
    return this.port.deps.app.clock();
  }

  private unopened(error: DomainError, stream: StreamAr): CoreError {
    if (error.code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
      const isAbsent = error.code === PolisErrors.NOT_FOUND.code;
      this.port.deps.app.logger.warn(
        this.port.op.ref.name,
        isAbsent
          ? 'Потока ещё нет в polis: действие со студентом отложено'
          : `polis не отдал поток: ${error.code}`,
        { streamId: stream.uuid },
      );
    }
    return CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
  }

  /** Отказ, которого школа не ждала, — её ошибка: человеку она не объяснит. */
  private shown(
    { step, error }: Exclude<StepsOutcome, { kind: 'done' }>,
    student: StudentAr,
  ): StudentPolisError {
    // Код — из объявленных отказов или базовых: ровно `StudentPolisError`
    if (SHOWN.has(error.code)) return error as StudentPolisError;
    this.port.deps.app.logger.error(
      this.port.op.ref.name,
      `polis отказал действию студента: ${step} — ${error.code}`,
      { studentId: student.uuid, error },
    );
    return CoreErrors.SERVER_INTERNAL.make();
  }
}
