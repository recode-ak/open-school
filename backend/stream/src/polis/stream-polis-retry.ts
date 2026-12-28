import type { StreamAr } from '@o-scl/domain/stream';
import { RetryLog, type RetryOutcome } from './retry-log';
import { StreamPolisAct } from './stream-polis-act';
import type {
  StreamActOutcome,
  StreamPolisActPort,
} from './stream-polis-act.types';

/**
 * Повтор начатого действия потока: завершить, снять или оставить ждать.
 *
 * @see ../student/job/finish-polis-steps.streams.test.ts
 */
export class StreamPolisRetry {
  /** `said` — о каких отказах журнал уже знает: живёт дольше прогона. */
  constructor(
    private readonly port: StreamPolisActPort,
    private readonly said: Set<string>,
  ) {}

  async retry(stream: StreamAr): Promise<RetryOutcome> {
    const { op, deps, createUow } = this.port;
    const begun = {
      meta: { streamId: stream.uuid },
      at: stream.begun()?.at,
    };
    const log = new RetryLog(deps.app.logger, op.ref.name, begun, this.said);
    const act = new StreamPolisAct(this.port);
    const source = await act.source(stream);
    if (!source.ok) {
      // Новому потоку нужно название модуля, а его знает школа
      return stream.begun()?.action === 'create'
        ? log.unclear('getModuleTitle', source.error, 'school')
        : log.unclear('getPolis', source.error);
    }
    // Время вызова — до вызова; конфликт версий — действие довели без нас
    stream.noteCall(deps.app.clock());
    const noted = createUow();
    noted.register(stream, deps.streams);
    if (!(await noted.commit()).ok) return 'skipped';

    const outcome = await act.repeat(stream, source.value, createUow());
    if (outcome.kind !== 'refused') return this.settle(outcome, log);
    const { step, error, isDecided } = outcome;
    // После решающего действие состоялось: снимать нечего, остальное дошлём
    if (isDecided || !RetryLog.isSettled(error)) return log.waits(step, error);
    log.refused(step, error);
    // Отказ — этому вызову: первый мог пройти
    const recorded = await act.isRecorded(stream);
    if (!recorded.ok) return log.unclear('getPolis', recorded.error);
    if (recorded.value) {
      const rest = await act.resume(stream, source.value, createUow());
      return this.settle(rest, log);
    }
    const reason = act.reason(error);
    return (await act.cancel(stream, reason)).ok ? 'settled' : 'skipped';
  }

  private settle(outcome: StreamActOutcome, log: RetryLog): RetryOutcome {
    switch (outcome.kind) {
      case 'done':
        return 'settled';
      case 'unfinished':
        // polis действие принял; отказ школы уже назвало само действие
        return RetryLog.pending(outcome.error);
      case 'silent':
      case 'refused':
        return log.unclear(outcome.step, outcome.error);
    }
  }
}
