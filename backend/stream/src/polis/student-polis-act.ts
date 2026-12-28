import { GetPolisUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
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
} from 'dmg-core';
import { DerivedPolisIds } from './derived-polis-ids';
import { StreamPolisSteps } from './stream-polis-steps';
import type {
  StepsOutcome,
  StudentPolisError,
} from './stream-polis-steps.types';
import type { BegunAct, StudentPolisActPort } from './student-polis-act.types';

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
  private readonly steps: StreamPolisSteps;

  constructor(private readonly port: StudentPolisActPort) {
    this.steps = new StreamPolisSteps(port.call);
  }

  /**
   * Полис потока — до «начато»: не ответил — ничего не записано. Полиса ещё
   * нет — тоже «сейчас недоступно»: его заведёт сверка потоков.
   */
  async open(stream: StreamAr): Promise<Result<StudentPolisSteps, CoreError>> {
    const ids = new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
    const res = await this.port.call(
      GetPolisUcDef,
      { polisId: ids.polisId },
      this.port.caller,
    );
    if (!res.ok) return err(this.unopened(res.error, stream));
    const { members, enrollmentOpen } = res.value;
    const leading = members.filter((it) => it.organizerSince !== undefined);
    return ok(
      new StudentPolisSteps({
        ids,
        organizers: new Set(leading.map((it) => it.person.personId)),
        isEnrollmentOpen: enrollmentOpen === true,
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
  async perform(act: BegunAct): Promise<Result<void, StudentPolisError>> {
    const { students, attempts } = this.port.deps;
    const uow = this.port.createUow();
    if (act.attempt) uow.register(act.attempt, attempts);
    uow.register(act.student, students);
    const begun = await uow.commit();
    if (!begun.ok) return begun;
    const outcome = await this.repeat(act);
    if (outcome.kind === 'done') return ok();
    if (outcome.kind === 'silent') return StudentErrors.POLIS_SILENT.err();
    const cancelled = await this.cancel(act.student);
    if (!cancelled.ok) return cancelled;
    return err(this.shown(outcome, act.student));
  }

  /** Шаги уже начатого действия; сделаны — запись завершена, не сохранена. */
  async repeat({ stream, student, polis }: BegunAct): Promise<StepsOutcome> {
    const steps = polis.of(student);
    const outcome = await this.steps.perform(steps, this.port.caller);
    if (outcome.kind === 'done') {
      new StudentFinishDcs(stream, student).finish();
    }
    return outcome;
  }

  /** polis отказал — действия не было. */
  async cancel(student: StudentAr): Promise<Result<unknown, CoreError>> {
    const uow = this.port.createUow();
    student.cancelBegun(this.port.now());
    uow.register(student, this.port.deps.students);
    return uow.commit();
  }

  private unopened(error: DomainError, stream: StreamAr): CoreError {
    if (error.code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
      const isAbsent = error.code === PolisErrors.NOT_FOUND.code;
      this.port.deps.app.logger.warn(
        this.port.source,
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
    { step, error }: Extract<StepsOutcome, { kind: 'refused' }>,
    student: StudentAr,
  ): StudentPolisError {
    // Код — из объявленных отказов или базовых: ровно `StudentPolisError`
    if (SHOWN.has(error.code)) return error as StudentPolisError;
    this.port.deps.app.logger.error(
      this.port.source,
      `polis отказал действию студента: ${step} — ${error.code}`,
      { studentId: student.uuid, error },
    );
    return CoreErrors.SERVER_INTERNAL.make();
  }
}
