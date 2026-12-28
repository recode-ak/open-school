import {
  FinishPolisStepsJobDef,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { CoreErrors, type DomainError, serializeError } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import { PolisUnavailable } from '../../polis/polis-unavailable';
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps } from '../../stream.module';
import { AttemptQueue } from './attempt-queue';

/**
 * Сколько ждать после последнего вызова polis: шагов у действия до двух, каждого
 * ждут 5 секунд, а в очереди polis он стоит до 10. Повтор раньше встретил бы
 * первый вызов — или саму операцию.
 */
const WAIT_MS = 20_000;

/** Что с начатым: доведено до ответа, осталось ждать, чужими руками сделано. */
type Outcome = 'settled' | 'waits' | 'silent' | 'skipped';

/** Начатые записи потока; не прочитались — `silent`, если polis лежит. */
type Begun = readonly StudentAr[] | 'silent' | 'unread';

/** Отказы шага, которые ничего не решили: повтор ещё может пройти. */
const UNSETTLED: ReadonlySet<string> = new Set([
  CoreErrors.SERVICE_UNAVAILABLE.code,
  CoreErrors.VERSION_CONFLICT.code,
]);

const isUnavailable = ({ code }: DomainError) =>
  code === CoreErrors.SERVICE_UNAVAILABLE.code;

/**
 * Разбор действий, на которые polis не ответил: повторяет их теми же id,
 * моментом и от того же человека. Прогон кончает только «недоступен»:
 * остальным polis тоже не ответит, а задания школы ждут друг друга. Тем же
 * кодом приходит и сбой polis на одной записи, поэтому каждый прогон начинает
 * с тех, кого дольше не пробовал: одна запись или поток остальных не держат.
 *
 * @see ./finish-polis-steps.job.test.ts
 */
export class FinishPolisStepsJob extends JobFromDef<
  typeof FinishPolisStepsJobDef,
  StreamDeps
> {
  private readonly queue = new AttemptQueue();

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(FinishPolisStepsJobDef, deps, module);
  }

  protected async run({ trace }: JobRun): Promise<JobReport> {
    const { streams, students } = this.resolve;
    const at = this.now();
    const due = (await students.marks()).filter(
      ({ calledAt = at }) => at - calledAt >= WAIT_MS,
    );
    const ids = new Set(due.map((it) => it.uuid));
    const found = await streams.findByIds([
      ...new Set(due.map((it) => it.streamId)),
    ]);

    let processed = 0;
    let failed = 0;
    for (const stream of this.queue.sorted(found)) {
      this.queue.note(stream);
      const begun = await this.begun(stream);
      if (begun === 'silent') return { processed, failed: failed + 1 };
      if (begun === 'unread') {
        failed++;
        continue;
      }
      const mine = begun.filter((it) => ids.has(it.uuid));
      for (const student of this.queue.sorted(mine)) {
        this.queue.note(student);
        const outcome = await this.finish(stream, student, trace);
        if (outcome === 'silent') return { processed, failed: failed + 1 };
        if (outcome === 'settled') processed++;
        if (outcome === 'waits') failed++;
      }
    }
    return { processed, failed };
  }

  private async begun({ uuid: streamId }: StreamAr): Promise<Begun> {
    try {
      return await this.resolve.students.findBegun(streamId);
    } catch (error) {
      if (error instanceof PolisUnavailable) return 'silent';
      this.resolve.app.logger.error(
        this.def.name,
        'Начатые записи потока не прочитались',
        { streamId, error: serializeError(error) },
      );
      return 'unread';
    }
  }

  private async finish(
    stream: StreamAr,
    student: StudentAr,
    trace: Trace,
  ): Promise<Outcome> {
    try {
      return await this.repeat(stream, student, trace);
    } catch (error) {
      this.resolve.app.logger.error(
        this.def.name,
        'Начатое действие студента не доведено',
        { studentId: student.uuid, error: serializeError(error) },
      );
      return 'waits';
    }
  }

  private async repeat(
    stream: StreamAr,
    student: StudentAr,
    trace: Trace,
  ): Promise<Outcome> {
    const { students } = this.resolve;
    const act = new StudentPolisAct({
      op: this,
      deps: this.resolve,
      caller: this.caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const polis = await act.read(stream);
    if (!polis.ok) return this.unclear(student, 'getPolis', polis.error);
    // Время вызова — до вызова; конфликт версий — действие довели без нас
    student.noteCall(this.now());
    const noted = this.createUow(trace);
    noted.register(student, students);
    if (!(await noted.commit()).ok) return 'skipped';

    const steps = { stream, student, polis: polis.value };
    const outcome = await act.repeat(steps);
    if (outcome.kind === 'silent') {
      return this.unclear(student, outcome.step, outcome.error);
    }
    if (outcome.kind === 'refused') {
      const { step, error } = outcome;
      this.report(student, step, error);
      if (UNSETTLED.has(error.code)) return 'waits';
      // Отказ — этому вызову: первый мог пройти
      const recorded = await act.isRecorded(steps);
      if (!recorded.ok) {
        return this.unclear(student, 'getParticipants', recorded.error);
      }
      if (!recorded.value) {
        return (await act.cancel(student)).ok ? 'settled' : 'skipped';
      }
      act.finish(steps);
    }
    const uow = this.createUow(trace);
    uow.register(student, students);
    return (await uow.commit()).ok ? 'settled' : 'skipped';
  }

  /** Записалось ли действие, неизвестно: ждать, а polis лежит — всем. */
  private unclear(
    student: StudentAr,
    step: string,
    error: DomainError,
  ): Outcome {
    if (isUnavailable(error)) return 'silent';
    this.report(student, step, error);
    return 'waits';
  }

  private report(student: StudentAr, step: string, error: DomainError): void {
    this.resolve.app.logger.warn(
      this.def.name,
      `polis отказал начатому действию студента: ${step} — ${error.code}`,
      { studentId: student.uuid, step, code: error.code, error },
    );
  }
}
