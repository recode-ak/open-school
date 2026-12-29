import {
  FinishPolisStepsJobDef,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { serializeError } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  ServiceUnavailable,
  type Trace,
} from 'dmg-core/app';
import { RetryLog, type RetryOutcome } from '../../polis/retry-log';
import { StreamPolisRetry } from '../../polis/stream-polis-retry';
import { StudentPolisRetry } from '../../polis/student-polis-retry';
import type { StreamDeps } from '../../stream.module';
import { AttemptQueue } from './attempt-queue';
import { StuckActs } from './stuck-acts';

/**
 * Сколько ждать после последнего вызова polis; повтор раньше встретил бы первый
 * вызов — или саму операцию. Прогон кончается на первом молчании, поэтому
 * худшее время — (шагов − 1) × 5 с срока ответа и 10 с, что последний вызов
 * стоит в очереди polis. 60 с — это 11 шагов: у действия с учёбой и задачами
 * их до 7 и ещё 2 повторных попытки имени цели. Запуск и завершение потока
 * длиннее, и срок их не покрывает: повтор идёт теми же id, а из двух вторых
 * фиксаций версия отметки пропустит одну.
 */
const WAIT_MS = 60_000;

/** Счёт прогона; `isSilent` — polis лежит: дальше идти незачем. */
type Tally = { processed: number; failed: number; isSilent: boolean };

/**
 * Разбор действий, на которые polis не ответил: повторяет их теми же id,
 * моментом и от того же человека. Прогон кончает только «недоступен»:
 * остальным polis тоже не ответит, а задания школы ждут друг друга. Тем же
 * кодом приходит и сбой polis на одной записи, поэтому каждый прогон начинает
 * с тех, кого дольше не пробовал, а потоки и студенты, замолчав, уступают друг
 * другу очередь: одна запись или поток остальных не держат. О молчании журнал
 * не говорит, а о действии, которое висит дольше часа, — ошибкой, один раз.
 *
 * @see ./finish-polis-steps.job.test.ts
 * @see ./finish-polis-steps.streams.test.ts
 */
export class FinishPolisStepsJob extends JobFromDef<
  typeof FinishPolisStepsJobDef,
  StreamDeps
> {
  private readonly streams = new AttemptQueue();
  private readonly students = new AttemptQueue();
  /** Неудачи, о которых журнал уже знает; перезапуск назовёт их снова. */
  private readonly said = new Set<string>();
  /** Прошлый прогон кончился на потоках: в этом они идут вторыми. */
  private isHeldByStreams = false;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(FinishPolisStepsJobDef, deps, module);
  }

  protected async run({ trace }: JobRun): Promise<JobReport> {
    const tally: Tally = { processed: 0, failed: 0, isSilent: false };
    const wereHeld = this.isHeldByStreams;
    // Замолчат студенты — вторыми в следующем прогоне идут уже они
    this.isHeldByStreams = false;
    if (wereHeld) await this.finishStudents(tally, trace);
    if (!tally.isSilent) {
      await this.finishStreams(tally, trace);
      this.isHeldByStreams = tally.isSilent;
    }
    if (!wereHeld && !tally.isSilent) await this.finishStudents(tally, trace);
    await this.tellStuck();
    const { processed, failed } = tally;
    return { processed, failed };
  }

  /** После попыток: доведённое и снятое этим же прогоном уже не висит. */
  private async tellStuck(): Promise<void> {
    const { streams, students } = this.resolve;
    const stuck = new StuckActs(
      await streams.marks(),
      await students.marks(),
      this.now(),
    );
    for (const act of stuck.all()) this.log(act.meta, act).stuck(act.text);
  }

  private async finishStreams(tally: Tally, trace: Trace): Promise<void> {
    const { streams } = this.resolve;
    const ids = this.due(await streams.marks());
    if (ids.size === 0) return;
    const begun = await this.read(tally, () => streams.findBegun(), {});
    const retry = new StreamPolisRetry(this.port(trace));
    const mine = begun.filter(({ uuid }) => ids.has(uuid));
    for (const stream of this.streams.sorted(mine)) {
      this.streams.note(stream);
      const log = this.log({ streamId: stream.uuid }, stream.begun());
      await this.finish(tally, log, () => retry.retry(stream, log));
      if (tally.isSilent) return;
    }
  }

  private async finishStudents(tally: Tally, trace: Trace): Promise<void> {
    const { streams, students } = this.resolve;
    const marks = await students.marks();
    const ids = this.due(marks);
    if (ids.size === 0) return;
    const due = marks.filter(({ uuid }) => ids.has(uuid));
    const streamIds = [...new Set(due.map((it) => it.streamId))];
    const found = await this.read(
      tally,
      () => streams.findByIds(streamIds),
      {},
    );
    for (const stream of this.streams.sorted(found)) {
      this.streams.note(stream);
      await this.finishStudentsOf(stream, ids, tally, trace);
      if (tally.isSilent) return;
    }
  }

  private async finishStudentsOf(
    stream: StreamAr,
    ids: ReadonlySet<string>,
    tally: Tally,
    trace: Trace,
  ): Promise<void> {
    const { uuid: streamId } = stream;
    const begun = await this.read<StudentAr>(
      tally,
      () => this.resolve.students.findBegun(streamId),
      { streamId },
    );
    const retry = new StudentPolisRetry(this.port(trace));
    const mine = begun.filter((it) => ids.has(it.uuid));
    for (const student of this.students.sorted(mine)) {
      this.students.note(student);
      const log = this.log({ studentId: student.uuid }, student.begun());
      await this.finish(tally, log, () => retry.retry(stream, student, log));
      if (tally.isSilent) return;
    }
  }

  /** Кого пора повторить: последний вызов polis был достаточно давно. */
  private due(
    marks: readonly { uuid: string; begun?: { readonly calledAt: number } }[],
  ): ReadonlySet<string> {
    const at = this.now();
    const due = marks.filter(
      ({ begun }) => begun !== undefined && at - begun.calledAt >= WAIT_MS,
    );
    return new Set(due.map(({ uuid }) => uuid));
  }

  /** Начатое; не прочиталось — пусто и отмечено в счёте. */
  private async read<T>(
    tally: Tally,
    find: () => Promise<readonly T[]>,
    meta: Record<string, string>,
  ): Promise<readonly T[]> {
    try {
      return await find();
    } catch (error) {
      tally.failed++;
      tally.isSilent = error instanceof ServiceUnavailable;
      if (!tally.isSilent) {
        this.resolve.app.logger.error(
          this.def.name,
          'Начатые действия не прочитались',
          { ...meta, error: serializeError(error) },
        );
      }
      return [];
    }
  }

  private async finish(
    tally: Tally,
    log: RetryLog,
    retry: () => Promise<RetryOutcome>,
  ): Promise<void> {
    const outcome = await this.attempt(log, retry);
    if (outcome === 'settled') tally.processed++;
    if (outcome === 'waits' || outcome === 'silent') tally.failed++;
    tally.isSilent = outcome === 'silent';
  }

  /** Исключение одной записи прогон не роняет. */
  private async attempt(
    log: RetryLog,
    retry: () => Promise<RetryOutcome>,
  ): Promise<RetryOutcome> {
    try {
      return await retry();
    } catch (error) {
      if (error instanceof ServiceUnavailable) return 'silent';
      return log.failed(error);
    }
  }

  private log(
    meta: Record<string, string>,
    begun: { readonly at: number } | undefined,
  ): RetryLog {
    const { logger } = this.resolve.app;
    const act = { meta, at: begun?.at };
    return new RetryLog(logger, this.def.name, act, this.said);
  }

  private port(trace: Trace) {
    return {
      op: this,
      deps: this.resolve,
      caller: this.caller,
      trace,
      createUow: () => this.createUow(trace),
    };
  }
}
