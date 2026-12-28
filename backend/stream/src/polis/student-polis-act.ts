import { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import {
  STUDENT_POLIS_REFUSALS,
  type StreamAr,
  type StreamPolisPlan,
  type StudentAr,
  StudentErrors,
  StudentFinishDcs,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  type DomainError,
  err,
  ok,
  type Result,
} from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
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
import { UnknownRefusal } from './unknown-refusal';

/**
 * Действие студента, которое записывают и школа, и polis (D-OS-28): прочитать
 * полис → зафиксировать «начато» → шаги polis → школьная половина. Отказ до
 * решающего шага снимает «начато»; всё прочее, и незнакомый отказ тоже,
 * оставляет его разбору (`finishPolisSteps`): действие в polis уже состоялось
 * или это неизвестно.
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
    const { students } = this.port.deps;
    // Начатую запись меняет только разбор: взялся — ответ уже за ним
    if ((await this.version(studentId)) !== version) {
      const isDone = await this.polis.isDone(students, studentId, begun);
      return isDone ? ok() : silent;
    }
    switch (outcome.kind) {
      case 'silent':
        return silent;
      case 'done':
        uow.register(student, students);
        return (await uow.commit()).ok ? ok() : silent;
      case 'refused': {
        if (UnknownRefusal.is(outcome.error)) return silent;
        if (outcome.isDecided) {
          return err(this.polis.failed(outcome, { studentId }));
        }
        const cancelled = await this.cancel(student);
        return cancelled.ok
          ? err(this.polis.shown(outcome, { studentId }))
          : silent;
      }
    }
  }

  private async version(studentId: string): Promise<number | undefined> {
    const marks = await this.port.deps.students.marks();
    return marks.find(({ uuid }) => uuid === studentId)?.version;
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
  repeat(act: BegunAct): Promise<StepsOutcome> {
    return this.advance(act, this.polis.perform(this.plan(act)));
  }

  /** То же, когда решающий шаг уже записан: остаются шаги после него. */
  resume(act: BegunAct): Promise<StepsOutcome> {
    return this.advance(act, this.polis.resume(this.plan(act)));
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

  /** Шаги пройдены — начатое завершается; сохраняет запись вызвавший. */
  private async advance(
    { stream, student }: BegunAct,
    run: Promise<StepsOutcome>,
  ): Promise<StepsOutcome> {
    const outcome = await run;
    if (outcome.kind === 'done') {
      new StudentFinishDcs(stream, student).finish();
    }
    return outcome;
  }

  private plan({ student, polis }: BegunAct): StreamPolisPlan {
    const plan = polis.of(student);
    if (plan !== undefined) return plan;
    // Недостижимо: шаги делают только у начатой записи
    throw new Error(`Запись ${student.uuid}: ничего не начато`);
  }
}
