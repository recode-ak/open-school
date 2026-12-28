import {
  FinishPolisStepsJobDef,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { CoreErrors, type DomainError } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import { PolisUnavailable } from '../../polis/polis-unavailable';
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps } from '../../stream.module';

/**
 * Сколько ждать после последнего вызова polis. Приложение ждёт ответа 5 секунд,
 * polis держит действие в очереди до 10: повтор раньше встретил бы первое.
 */
const WAIT_MS = 10_000;

/** Что с начатым: доведено до ответа, осталось ждать, чужими руками сделано. */
type Outcome = 'settled' | 'waits' | 'silent' | 'skipped';

/** Ответ, после которого неизвестно, записалось ли действие в прошлый раз. */
const isUnclear = ({ code }: DomainError) =>
  code === CoreErrors.SERVICE_UNAVAILABLE.code ||
  code === CoreErrors.VERSION_CONFLICT.code;

/**
 * Разбор действий, на которые polis не ответил: повторяет их теми же id,
 * моментом и от того же человека. Молчание кончает прогон: остальным polis
 * тоже не ответит, а задания школы ждут друг друга.
 *
 * @see ./finish-polis-steps.job.test.ts
 */
export class FinishPolisStepsJob extends JobFromDef<
  typeof FinishPolisStepsJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(FinishPolisStepsJobDef, deps, module);
  }

  protected async run({ trace }: JobRun): Promise<JobReport> {
    const begun = await this.begun();
    if (begun === undefined) return { processed: 0, failed: 1 };
    const at = this.now();
    const due = begun.filter(
      (it) => at - (it.begun()?.calledAt ?? at) >= WAIT_MS,
    );
    const ids = [...new Set(due.map((it) => it.view().streamId))];
    const streams = await this.resolve.streams.findByIds(ids);

    let processed = 0;
    let failed = 0;
    for (const student of due) {
      const stream = streams.find((it) => student.belongsToStream(it.uuid));
      if (stream === undefined) continue;
      const outcome = await this.finish(stream, student, trace);
      if (outcome === 'settled') processed++;
      if (outcome === 'waits' || outcome === 'silent') failed++;
      if (outcome === 'silent') break;
    }
    return { processed, failed };
  }

  /** `undefined` — polis лежит: участие начатых записей не прочитать. */
  private async begun(): Promise<readonly StudentAr[] | undefined> {
    try {
      return await this.resolve.students.findBegun();
    } catch (error) {
      if (error instanceof PolisUnavailable) return undefined;
      throw error;
    }
  }

  private async finish(
    stream: StreamAr,
    student: StudentAr,
    trace: Trace,
  ): Promise<Outcome> {
    const { students } = this.resolve;
    const act = this.act(trace);
    const polis = await act.open(stream);
    if (!polis.ok) return 'silent';
    // Время вызова — до вызова; конфликт версий — действие довели без нас
    student.noteCall(this.now());
    const noted = this.createUow(trace);
    noted.register(student, students);
    if (!(await noted.commit()).ok) return 'skipped';

    const steps = { stream, student, polis: polis.value };
    const outcome = await act.repeat(steps);
    if (outcome.kind === 'silent') return 'silent';
    if (outcome.kind === 'refused') {
      if (isUnclear(outcome.error)) return 'waits';
      this.resolve.app.logger.warn(
        this.def.name,
        `polis отказал начатому действию студента: ${outcome.step} — ${outcome.error.code}`,
        { studentId: student.uuid, error: outcome.error },
      );
      return (await act.cancel(student)).ok ? 'settled' : 'skipped';
    }
    const uow = this.createUow(trace);
    uow.register(student, students);
    return (await uow.commit()).ok ? 'settled' : 'skipped';
  }

  private act(trace: Trace): StudentPolisAct {
    return new StudentPolisAct({
      deps: this.resolve,
      source: this.def.name,
      caller: this.caller,
      call: (def, input, by) => this.call(def, input, by, trace),
      createUow: () => this.createUow(trace),
      now: () => this.now(),
    });
  }
}
