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
} from '@o-scl/domain/stream';
import {
  type Caller,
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
import { EnrollmentAttemptId } from '../../enrollment-attempt/enrollment-attempt-id';
import type { StreamDeps } from '../../stream.module';

/** Загруженное — свои данные, контекст правил зачисления. */
type Loaded = {
  readonly stream: StreamAr;
  readonly userId: string;
  readonly attempt?: EnrollmentAttemptAr;
  readonly at: Timestamp;
  readonly userStudents: readonly StudentAr[];
  readonly userStreams: readonly StreamAr[];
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

  /** Свои данные: поток, субъект, его записи, потоки этих записей и попытки пары. */
  protected async load({ streamId }: Input, caller: Caller<Identified>) {
    const { streams, students, attempts } = this.resolve;
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    const userId = this.subject(caller).uuid;
    const attempt = await attempts.findByPair(userId, streamId);
    const userStudents = await students.findByUser(userId);
    const streamIds = [...new Set(userStudents.map((s) => s.view().streamId))];
    const found = await Promise.all(
      streamIds.map((id) => streams.findById(id)),
    );
    const userStreams = found.filter((s): s is StreamAr => s !== undefined);
    return ok({
      stream,
      userId,
      attempt,
      at: this.now(),
      userStudents,
      userStreams,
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
   * потока записывается снова (`reenroll`), иначе — новая запись.
   */
  protected async execute(
    { enrollmentKey }: Input,
    { stream, userId, attempt, at, userStudents }: Loaded,
    uow: UnitOfWork,
  ): Promise<
    Result<
      RawOutputOf<typeof EnrollStudentUcDef>,
      UseCaseErrorOf<typeof EnrollStudentUcDef>
    >
  > {
    // Запись пары пишется при любом исходе и раньше студента: две
    // параллельные попытки одной пары сталкиваются на её версии.
    if (stream.view().requiresEnrollmentKey) {
      let record = attempt;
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
      uow.register(record, this.resolve.attempts);
      const outcome = recorded.value;
      if (outcome.outcome === 'failed') {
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
    // Ушедший до старта записывается снова той же записью (SC-9): своя
    // запись этого потока — та же, что видит карточка (`OwnStudentDqs`).
    const own = new OwnStudentDqs(userStudents).inStream(stream.uuid);
    if (entry === 'enrollment' && own?.outcomeCategory() === 'abandoned') {
      const reenrolled = own.reenroll(stream.view().moduleId, at);
      if (!reenrolled.ok) {
        // biome-ignore lint/plugin: ERR-01: недостижимо — запись выбрана по категории «ушёл», переход reenroll принимает только её
        throw new Error('reenroll отказал ушедшей записи');
      }
      uow.register(own, this.resolve.students);
      return ok({ outcome: 'enrolled', studentId: own.uuid });
    }
    // Вид входа выбрал поток: набор — зачисление, идущий — заявка ментору.
    const created = StudentAr.create(
      {
        uuid: crypto.randomUUID(),
        streamId: stream.uuid,
        userId,
        moduleId: stream.view().moduleId,
        firstStepId,
        entry,
      },
      at,
    );
    if (!created.ok) return created;
    uow.register(created.value, this.resolve.students);
    return ok({
      outcome: entry === 'enrollment' ? 'enrolled' : 'requested',
      studentId: created.value.uuid,
    });
  }
}
