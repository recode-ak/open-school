import type { ModulePrerequisite } from '@o-scl/domain/course/contract';
import { GetModulePrerequisiteUcDef } from '@o-scl/domain/course/contract';
import {
  EnrollmentAttemptAr,
  type EnrollmentAttemptPair,
  EnrollStudentUcDef,
  OwnStudentDqs,
  PassedModulesDqs,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  StudentAr,
  StudentArDef,
  type StudentErrors,
  type StudentMark,
  StudentRules,
} from '@o-scl/domain/stream';
import {
  type Caller,
  type CoreError,
  CoreErrors,
  type ErrorOf,
  err,
  type Identified,
  ok,
  type Result,
  type Timestamp,
  type UseCaseErrorOf,
} from 'dmg-core';
import {
  type ParsedInputOf,
  type RawOutputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import { EnrollmentAttemptId } from '../../enrollment-attempt/enrollment-attempt-id';
import { StudentPolisAct } from '../../polis/student-polis-act';
import { StreamGate } from '../../stream/stream-gate';
import type { StreamDeps } from '../../stream.module';

/** Загруженное — свои данные, контекст правил зачисления. */
type Loaded = {
  readonly stream: StreamAr;
  readonly userId: string;
  readonly attempt?: EnrollmentAttemptAr;
  readonly at: Timestamp;
  readonly userStudents: readonly StudentAr[];
  readonly userStreams: readonly StreamAr[];
  /** Начатая запись в этот поток — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
  /** Отметки записей потока до их чтения. */
  readonly seen: readonly StudentMark[];
};

/** Контекст правила `prerequisitePassed` — ответ модуля курсов (D-58, `fetch`). */
type Fetched = { readonly prerequisite: ModulePrerequisite };

type Input = ParsedInputOf<typeof EnrollStudentUcDef>;

export class EnrollStudentUc extends UseCaseFromDef<
  typeof EnrollStudentUcDef,
  StreamDeps,
  Loaded,
  Identified,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(EnrollStudentUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  /** Свои данные: поток, субъект, его записи, потоки этих записей и попытки пары. */
  protected async load({ streamId }: Input, caller: Caller<Identified>) {
    const { streams, students, attempts } = this.resolve;
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    const userId = this.subject(caller).uuid;
    const attempt = await attempts.findByPair(userId, streamId);
    const seen = await new StreamGate(this.resolve).marks(streamId);
    const userStudents = await students.findByUser(userId);
    const streamIds = [...new Set(userStudents.map((s) => s.view().streamId))];
    const userStreams = await streams.findByIds(streamIds);
    const begun = await students.findBegun(streamId);
    return ok({
      touched: begun.filter((it) => it.isOwnedBy(userId)),
      stream,
      userId,
      attempt,
      at: this.now(),
      userStudents,
      userStreams,
      seen,
    });
  }

  /** Условие допуска — `this.call` (фасад `course`, D-43) после Policy (D-58). */
  protected override async fetch(
    _: Input,
    { stream, userStudents, userStreams }: Loaded,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const passedModuleIds = new PassedModulesDqs(
      userStudents,
      userStreams,
    ).moduleIds();
    const prerequisite = await this.call(
      GetModulePrerequisiteUcDef,
      { moduleId: stream.view().moduleId, passedModuleIds },
      caller,
      trace,
    );
    if (!prerequisite.ok) return prerequisite;
    return ok({ prerequisite: prerequisite.value });
  }

  /**
   * Кодовое слово сверяется последним: у тех, кому записываться нельзя, оно не
   * тратится. Неверное слово — исход `ok` с записью попытки в той же единице
   * работы: отказ UC ничего не пишет. В наборе своя ушедшая запись этого
   * потока записывается снова (`reenroll`), иначе — новая запись. Зачисление
   * записывает и polis: попытка слова тратится вместе с «начато», поэтому
   * молчание polis до нажатия её не съедает.
   */
  protected async execute(
    { enrollmentKey }: Input,
    { stream, userId, attempt, at, userStudents, seen }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ): Promise<
    Result<
      RawOutputOf<typeof EnrollStudentUcDef>,
      UseCaseErrorOf<typeof EnrollStudentUcDef>
    >
  > {
    // Запись пары пишется при любом исходе и раньше студента: две
    // параллельные попытки одной пары сталкиваются на её версии.
    let record: EnrollmentAttemptAr | undefined;
    if (stream.view().requiresEnrollmentKey) {
      record = attempt;
      if (record === undefined) {
        const pair: EnrollmentAttemptPair = { userId, streamId: stream.uuid };
        const created = EnrollmentAttemptAr.create(
          { uuid: EnrollmentAttemptId.of(pair), ...pair },
          at,
        );
        if (!created.ok) return created;
        record = created.value;
      }
      const recorded = record.record(
        stream.acceptsEnrollmentKey(enrollmentKey),
        at,
        stream.enrollmentKeyChangedAt(),
      );
      if (!recorded.ok) return recorded;
      const outcome = recorded.value;
      if (outcome.outcome === 'failed') {
        uow.register(record, this.resolve.attempts);
        return ok(
          outcome.lockedUntil === undefined
            ? {
                outcome: 'wrong_key',
                attemptsLeft: outcome.attemptsLeft,
              }
            : {
                outcome: 'wrong_key',
                attemptsLeft: outcome.attemptsLeft,
                lockedUntil: outcome.lockedUntil,
              },
        );
      }
    }
    const firstStepId = stream.firstStepId();
    if (firstStepId === undefined) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — правило streamHasSteps отказывает потоку без шагов до execute
      throw new Error('Правило streamHasSteps пропустило поток без шагов');
    }
    const entry = stream.entry();
    if (entry === 'closed') {
      // biome-ignore lint/plugin: ERR-01: недостижимо — правило streamOpen отказывает закрытому потоку до execute
      throw new Error('Правило streamOpen пропустило закрытый поток');
    }
    const { moduleId } = stream.view();
    const admit = (now: StreamAr, marks: readonly StudentMark[]) =>
      this.admit(now, EnrollStudentUc.appeared(userId, seen, marks));
    const uuid = crypto.randomUUID();
    const input = {
      uuid,
      streamId: stream.uuid,
      userId,
      moduleId,
      firstStepId,
    };
    // Вид входа выбрал поток: идущий — заявка ментору, polis о ней не знает.
    if (entry === 'request') {
      const requested = StudentAr.create({ ...input, entry }, at);
      if (!requested.ok) return requested;
      const followed = await new StudentCommandTasks({
        op: this,
        deps: this.resolve,
        caller,
        trace,
      }).follow({ stream, after: requested.value, by: userId });
      if (!followed.ok) return followed;
      return new StreamGate(this.resolve).enter(stream, uow, (now, marks) => {
        const admitted = admit(now, marks);
        if (!admitted.ok) return admitted;
        if (record) uow.register(record, this.resolve.attempts);
        uow.register(requested.value, this.resolve.students);
        return ok({ outcome: 'requested' as const, studentId: uuid });
      });
    }
    const act = new StudentPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const polis = await act.open(stream);
    if (!polis.ok) return polis;
    // Ушедший до старта записывается снова той же записью (SC-9): своя
    // запись этого потока — та же, что видит карточка (`OwnStudentDqs`).
    const own = new OwnStudentDqs(userStudents).inStream(stream.uuid);
    const left = own?.outcomeCategory() === 'abandoned' ? own : undefined;
    const studentId = left?.uuid ?? uuid;
    const periodId = act.periodId(stream, studentId, 'self', at);
    let student = left;
    if (student === undefined) {
      const created = StudentAr.createBegun(input, periodId, at);
      if (!created.ok) return created;
      student = created.value;
    } else if (!student.begin('reenroll', { by: userId, periodId }, at).ok) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — запись выбрана по категории «ушёл», а начатую остановило правило noBegun
      throw new Error('reenroll отказал ушедшей записи');
    }
    const done = await act.perform(
      { stream, student, polis: polis.value },
      uow,
      { attempt: record, admit },
    );
    if (!done.ok) return done;
    return ok({ outcome: 'enrolled', studentId });
  }

  /**
   * Поток мог смениться, пока человек ждал: запущен — он нажал вовремя,
   * завершён — записываться некуда. Или он нажал дважды (`twin` — запись
   * другого нажатия), и записан уже там.
   */
  private admit(
    stream: StreamAr,
    twin: StudentMark | undefined,
  ): Result<
    void,
    | CoreError
    | ErrorOf<
        typeof StudentErrors.ENROLLMENT_CLOSED | typeof StudentErrors.NO_STEPS
      >
  > {
    if (twin) {
      const { uuid } = twin;
      const aggregate = StudentArDef.name;
      return CoreErrors.VERSION_CONFLICT.err({ aggregate, uuid });
    }
    const { streamOpen, streamHasSteps } = StudentRules.rules;
    const open = streamOpen.check({ stream });
    return open.ok ? streamHasSteps.check({ stream }) : open;
  }

  /** Запись этого человека, которой не было, когда операция читала его записи. */
  private static appeared(
    userId: string,
    seen: readonly StudentMark[],
    marks: readonly StudentMark[],
  ): StudentMark | undefined {
    const known = new Set(seen.map(({ uuid }) => uuid));
    return marks.find((it) => it.userId === userId && !known.has(it.uuid));
  }
}
