import type { StreamAr, StreamPolisGap } from '@o-scl/domain/stream';
import type { DomainError, Timestamp } from 'dmg-core';
import type { AppContext } from 'dmg-core/app';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Сколько polis молчит до того, как об этом узнают администраторы. */
const OUTAGE_MS = 30 * MINUTE;

/** Отказ polis на шаге потока. */
type Refusal = { readonly step: string; readonly error: DomainError };

/**
 * Память сверки между прогонами: о чём уже сказано в журнале, давно ли молчит
 * polis и какие завершённые потоки сошлись. Прогон идёт каждые 5 минут, и без
 * неё один и тот же отказ повторялся бы 288 раз в день. Только в процессе:
 * перезапуск скажет о прежнем ещё раз — по разу.
 */
export class PolisSyncWatch {
  /** Поток → сказанное о нём последним. */
  private readonly said = new Map<string, string>();
  /** Завершённый поток → когда сошёлся с polis. */
  private readonly settled = new Map<string, Timestamp>();
  private silentSince: Timestamp | undefined;
  private isOutageSaid = false;

  constructor(
    private readonly source: string,
    private readonly logger: AppContext['logger'],
  ) {}

  /** Завершённый поток, сошедшийся меньше суток назад: читать его незачем. */
  isSettled(stream: StreamAr, at: Timestamp): boolean {
    const since = this.settled.get(stream.uuid);
    return since !== undefined && at - since < DAY;
  }

  settle(stream: StreamAr, at: Timestamp): void {
    if (stream.isFinished()) this.settled.set(stream.uuid, at);
  }

  /** Что с потоком не сошлось; то же, что в прошлый раз, — молча. */
  report(
    { uuid: streamId }: StreamAr,
    gaps: readonly StreamPolisGap[],
    refusal?: Refusal,
  ): void {
    const code = refusal?.error.code;
    const meta = { streamId, step: refusal?.step, code, gaps };
    const key = JSON.stringify(meta);
    if (gaps.length === 0 && refusal === undefined) {
      this.said.delete(streamId);
      return;
    }
    if (this.said.get(streamId) === key) return;
    this.said.set(streamId, key);
    if (refusal === undefined) {
      this.logger.info(this.source, 'Поток расходится с polis', meta);
    } else {
      const text = `polis отказал потоку: ${refusal.step} — ${code}`;
      this.logger.warn(this.source, text, { ...meta, error: refusal.error });
    }
  }

  silent(at: Timestamp): void {
    this.silentSince ??= at;
    const lasts = at - this.silentSince;
    if (lasts < OUTAGE_MS || this.isOutageSaid) return;
    this.isOutageSaid = true;
    this.logger.error(
      this.source,
      `polis не отвечает уже ${Math.round(lasts / MINUTE)} мин: школа работает, но изменения в потоках туда не доходят`,
    );
  }

  answered(): void {
    if (this.isOutageSaid) {
      this.logger.warn(
        this.source,
        'polis снова отвечает, изменения досылаются',
      );
    }
    this.silentSince = undefined;
    this.isOutageSaid = false;
  }
}
