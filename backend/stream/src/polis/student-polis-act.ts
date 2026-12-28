import { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import {
  STUDENT_POLIS_REFUSALS,
  type StreamAr,
  type StudentAr,
  StudentErrors,
  StudentFinishDcs,
  type StudentMark,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  type DomainError,
  err,
  ok,
  type Result,
} from 'dmg-core';
import { ServiceUnavailable, type UnitOfWork } from 'dmg-core/app';
import { StreamGate } from '../stream/stream-gate';
import { ActPolis } from './act-polis';
import { DerivedPolisIds } from './derived-polis-ids';
import type { StepsOutcome } from './stream-polis-steps.types';
import type {
  BeginOptions,
  BegunAct,
  StudentPolisActPort,
  StudentPolisError,
} from './student-polis-act.types';

/**
 * Действие студента, которое записывают и школа, и polis (D-OS-28): прочитать
 * полис → зафиксировать «начато» → шаги polis → школьная половина. Отказ
 * снимает «начато», молчание оставляет его разбору (`finishPolisSteps`).
 *
 * @see ./student-polis-act.test.ts
 */
export class StudentPolisAct {
  private readonly polis: ActPolis<(typeof STUDENT_POLIS_REFUSALS)[number]>;

  constructor(private readonly port: StudentPolisActPort) {
    this.polis = new ActPolis(port, STUDENT_POLIS_REFUSALS);
  }

  /** Полис потока — до «начато»: не ответил — ничего не записано. */
  async open(stream: StreamAr): Promise<Result<StudentPolisSteps, CoreError>> {
    const read = await this.read(stream);
    if (read.ok) return read;
    return err(this.polis.unopened(read.error, { streamId: stream.uuid }));
  }

  /** Полис потока; отказ — как его дал polis. */
  async read(
    stream: StreamAr,
  ): Promise<Result<StudentPolisSteps, DomainError>> {
    const ids = new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
    const organizers = await this.polis.organizers(ids.polisId);
    if (!organizers.ok) return organizers;
    return ok(new StudentPolisSteps({ ids, organizers: organizers.value }));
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
   * Фиксирует «начато», проходит шаги и записывает завершённое в `uow` — вместе
   * с событиями. Ждать polis операция может дольше срока разбора, и тогда
   * действие доводит он: доведено — это тот же успех, писать уже нечего.
   */
  async perform<E extends DomainError = never>(
    act: BegunAct,
    uow: UnitOfWork,
    options: BeginOptions<E> = {},
  ): Promise<Result<void, E | StudentPolisError>> {
    const now = await this.begin(act, options);
    if (!now.ok) return now;
    const { student } = act;
    const { uuid: studentId, version } = student;
    const begun = student.begun();
    // Пока запись начата, поток прежним и останется: завершают по нему
    const outcome = await this.repeat({ ...act, stream: now.value });
    const silent = StudentErrors.POLIS_SILENT.err();
    const mark = await this.mark(studentId);
    // Начатую запись меняет только разбор: взялся — ответ уже за ним
    if (mark?.version !== version) {
      return (await this.isDone(begun, mark)) ? ok() : silent;
    }
    switch (outcome.kind) {
      case 'silent':
        return silent;
      case 'done':
        uow.register(student, this.port.deps.students);
        return (await uow.commit()).ok ? ok() : silent;
      case 'refused': {
        const cancelled = await this.cancel(student);
        return cancelled.ok
          ? err(this.polis.shown(outcome, { studentId }))
          : silent;
      }
    }
  }

  /**
   * Довёл ли разбор это самое действие. Ещё пробует, снял по отказу polis или
   * запись не прочитать — нет: о том, чем кончится, скажет он.
   */
  private async isDone(
    begun: ReturnType<StudentAr['begun']>,
    mark: StudentMark | undefined,
  ): Promise<boolean> {
    if (!begun || !mark || mark.calledAt !== undefined) return false;
    try {
      const stored = await this.port.deps.students.findById(mark.uuid);
      return stored?.hasDone(begun) === true;
    } catch (error) {
      if (error instanceof ServiceUnavailable) return false;
      throw error;
    }
  }

  private async mark(studentId: string): Promise<StudentMark | undefined> {
    const marks = await this.port.deps.students.marks();
    return marks.find(({ uuid }) => uuid === studentId);
  }

  /** «Начато» — по потоку, какой он сейчас: полис читали, а он мог смениться. */
  private begin<E extends DomainError>(
    { stream, student }: BegunAct,
    { admit, attempt }: BeginOptions<E>,
  ): Promise<Result<StreamAr, E | StudentPolisError>> {
    const { deps } = this.port;
    const uow = this.port.createUow();
    return new StreamGate(deps).enter(stream, uow, (now, marks) => {
      const admitted = admit?.(now, marks) ?? ok();
      if (!admitted.ok) return admitted;
      // Срок разбора идёт от вызова, а не от нажатия
      student.noteCall(this.polis.now());
      if (attempt) uow.register(attempt, deps.attempts);
      uow.register(student, deps.students);
      return ok(now);
    });
  }

  /** Шаги уже начатого действия; сделаны — запись завершена, не сохранена. */
  async repeat({ stream, student, polis }: BegunAct): Promise<StepsOutcome> {
    const outcome = await this.polis.perform(polis.of(student));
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
    const res = await this.polis.call(GetParticipantsUcDef, { polisId });
    if (!res.ok) return res;
    return ok(polis.isRecorded(student, res.value.participants));
  }

  /** Записано в polis — завершить начатое; сохраняет запись вызвавший. */
  finish({ stream, student }: Pick<BegunAct, 'stream' | 'student'>): void {
    new StudentFinishDcs(stream, student).finish();
  }

  /** Причина отказа словами — нажавшему, который ответа не видел. */
  reason(error: DomainError): string {
    return this.polis.reason(error);
  }

  /** polis отказал — действия не было; `told` — сообщить об этом нажавшему. */
  async cancel(
    student: StudentAr,
    told?: { streamTitle: string; reason: string },
  ): Promise<Result<unknown, CoreError>> {
    const uow = this.port.createUow();
    student.cancelBegun(this.polis.now(), told);
    uow.register(student, this.port.deps.students);
    return uow.commit();
  }
}
