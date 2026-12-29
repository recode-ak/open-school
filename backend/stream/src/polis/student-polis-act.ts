import { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import { ListAppTasksUcDef } from '@o-scl/domain/projects/contract';
import {
  BegunStudy,
  STUDENT_POLIS_REFUSALS,
  STUDY_LESSON,
  type StreamAr,
  type StreamPolisPlan,
  type StreamPolisStep,
  type StudentAr,
  StudentErrors,
  StudentFinishDcs,
  StudentPolisSteps,
  StudyGoalsDcs,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  type DomainError,
  err,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import { StudentActTasks } from '../app-tasks/student-act-tasks';
import { StreamGate } from '../stream/stream-gate';
import { ActPolis } from './act-polis';
import { DerivedPolisIds } from './derived-polis-ids';
import type { StepsOutcome } from './stream-polis-steps.types';
import { StudentNames } from './student-names';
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
 * или это неизвестно. За шагами действия идут шаги учёбы (`StudyGoalsDcs`), за
 * ними — дела людей (`StudentActTasks`); очередь `tasks` держит сама операция.
 *
 * @see ./student-polis-act.test.ts
 */
export class StudentPolisAct {
  private readonly polis: ActPolis<(typeof STUDENT_POLIS_REFUSALS)[number]>;
  private readonly names: StudentNames;
  private readonly tasks: StudentActTasks;

  constructor(private readonly port: StudentPolisActPort) {
    this.polis = new ActPolis(port, STUDENT_POLIS_REFUSALS);
    this.names = new StudentNames(this.polis.call);
    this.tasks = new StudentActTasks(port.deps);
  }

  /** Меняет ли перемена урок: внутри урока учёба в polis не пишет. */
  movesLesson(stream: StreamAr, before: StudentAr, after: StudentAr): boolean {
    const goals = new StudyGoalsDcs({ stream, ids: this.ids(stream) });
    return goals.movesLesson(before, after);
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
    const ids = this.ids(stream);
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
    return this.ids(stream).periodId(studentId, { from, came });
  }

  /**
   * Фиксирует «начато», проходит шаги и записывает завершённое в `uow` — вместе
   * с событиями. Ждать polis операция может дольше срока разбора, и тогда
   * действие доводит он: доведено — это тот же успех, писать уже нечего.
   *
   * Имена читаются до «начато»: нет их — нет и действия. Всё остальное — в
   * очереди учёбы: сверка уроков и чужие новые цели ждут школьной записи.
   */
  async perform<E extends DomainError = never>(
    act: BegunAct,
    uow: UnitOfWork,
    options: BeginOptions<E> = {},
  ): Promise<Result<void, E | StudentPolisError>> {
    const named = await this.learnNames(act);
    if (!named.ok) return named;
    return this.port.deps.taskTurns.run(STUDY_LESSON, () =>
      this.performInTurn(act, uow, options),
    );
  }

  private async performInTurn<E extends DomainError>(
    act: BegunAct,
    uow: UnitOfWork,
    options: BeginOptions<E>,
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
          // Действие уже состоялось, остальное дошлёт разбор
          this.polis.failed(outcome, { studentId });
          return silent;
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
    return this.advance(act, (plan, at) => this.polis.perform(plan, at));
  }

  /** То же, когда решающий шаг уже записан: остаются шаги после него. */
  resume(act: BegunAct): Promise<StepsOutcome> {
    return this.advance(act, (plan, at) => this.polis.resume(plan, at));
  }

  /** Записано ли начатое в polis; отказ — прочитать не дали. */
  async isRecorded(act: BegunAct): Promise<Result<boolean, DomainError>> {
    const { stream, student, polis } = act;
    if (student.begun()?.action === 'completeStep') {
      return this.isLessonClosed(act);
    }
    const { polisId } = this.ids(stream);
    const res = await this.polis.call(GetParticipantsUcDef, { polisId });
    if (!res.ok) return res;
    return ok(polis.isRecorded(student, res.value.participants));
  }

  /** Завершение шага решает закрытый урок: он уже не среди открытых. */
  private async isLessonClosed(
    act: BegunAct,
  ): Promise<Result<boolean, DomainError>> {
    const closing = this.study(act).find(({ name }) => name === 'closeAppTask');
    if (closing?.name !== 'closeAppTask') return ok(true);
    const open = await this.polis.call(ListAppTasksUcDef, {
      app: 'open-school',
      kind: STUDY_LESSON,
    });
    if (!open.ok) return open;
    return ok(open.value.every(({ app }) => app?.key !== closing.input.key));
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
    act: BegunAct,
    send: (plan: StreamPolisPlan, begunAt: Timestamp) => Promise<StepsOutcome>,
  ): Promise<StepsOutcome> {
    const named = await this.learnNames(act);
    if (!named.ok) {
      const { error } = named;
      const step = 'createProject';
      return { kind: 'silent', step, isDecided: false, passed: [], error };
    }
    const { stream, student } = act;
    const plan = await this.plan(act);
    const at = student.begun()?.at ?? this.polis.now();
    const outcome = await send(plan, at);
    if (outcome.kind === 'done') {
      new StudentFinishDcs(stream, student).finish();
      const skipped = outcome.skipped?.flatMap(({ steps }) => steps) ?? [];
      const done = plan.steps.filter((it) => !skipped.includes(it));
      BegunStudy.link([student], done, at);
    }
    return outcome;
  }

  private learnNames(act: BegunAct): Promise<Result<void, CoreError>> {
    return this.names.learn(
      BegunStudy.newcomers([act.student], this.study(act)),
    );
  }

  private async plan(act: BegunAct): Promise<StreamPolisPlan> {
    const { stream, student, polis } = act;
    const plan = polis.of(student);
    if (plan !== undefined) {
      const tasks = await this.tasks.steps(stream, student);
      const steps = [...plan.steps, ...this.study(act), ...tasks];
      return { ...plan, steps };
    }
    // Недостижимо: шаги делают только у начатой записи
    throw new Error(`Запись ${student.uuid}: ничего не начато`);
  }

  private study({ stream, student }: BegunAct): readonly StreamPolisStep[] {
    const names = this.names.all();
    const study = new BegunStudy({ ids: this.ids(stream), names });
    return study.ofStudent(stream, student);
  }

  private ids(stream: StreamAr): DerivedPolisIds {
    return new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
  }
}
