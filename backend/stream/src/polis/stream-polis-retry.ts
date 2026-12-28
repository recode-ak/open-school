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
  constructor(private readonly port: StreamPolisActPort) {}

  async retry(stream: StreamAr): Promise<RetryOutcome> {
    const { op, deps, createUow } = this.port;
    const log = new RetryLog(deps.app.logger, op.ref.name, {
      streamId: stream.uuid,
    });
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
    if (!log.refused(outcome.step, outcome.error)) return 'waits';
    // После решающего действие состоялось: снимать нечего, остальное дошлём
    if (outcome.isDecided) return 'waits';
    // Отказ — этому вызову: первый мог пройти
    const recorded = await act.isRecorded(stream);
    if (!recorded.ok) return log.unclear('getPolis', recorded.error);
    if (recorded.value) {
      const rest = await act.resume(stream, source.value, createUow());
      return this.settle(rest, log);
    }
    const reason = act.reason(outcome.error);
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
