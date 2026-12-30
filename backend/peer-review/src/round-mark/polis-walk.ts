import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import type { JobReport, JobRun, UnitOfWork } from 'dmg-core/app';
import type { PeerReviewDeps } from '../peer-review.module';

/** Как обходить. */
type Walk<T> = {
  /** Имя записи: по нему прогоны узнают ту, на которой встали. */
  keyOf(item: T): string;
  /** Шаг; ответ — изменил ли он что-нибудь. */
  step(item: T, uow: UnitOfWork): Promise<Result<boolean, DomainError>>;
};

/**
 * Обход кругов заданием. На одном polis замолчал — прогон кончен: остальным он,
 * скорее всего, тоже не ответит. Но тем же кодом приходит и сбой polis на одном
 * круге, поэтому замолчавшие в следующем прогоне идут последними, а прогон
 * считает сбой; строка в журнале — одна за всё молчание. Другой отказ — сбой
 * одной записи. Между изменёнными кругами — передышка: каждая запись занимает у
 * polis файл целиком.
 *
 * Держит память о молчании, поэтому у задания он один на все прогоны.
 *
 * @see ./polis-walk.test.ts
 */
export class PolisWalk {
  private isSilenceTold = false;
  /** На ком вставали, от давних к недавним: `Set` хранит порядок добавления. */
  private readonly stuck = new Set<string>();

  constructor(
    private readonly deps: Pick<PeerReviewDeps, 'app' | 'pause'>,
    /** Имя задания в журнале. */
    private readonly name: string,
    /** Что сделает следующий прогон, когда polis ответит. */
    private readonly later: string,
  ) {}

  /** `items` — что обходить; прочитать не вышло — отказ чтения. */
  async over<T>(
    job: JobRun,
    items: Result<readonly T[], DomainError>,
    { keyOf, step }: Walk<T>,
  ): Promise<JobReport> {
    if (!items.ok) {
      const isSilent = PolisWalk.isSilence(items.error);
      this.note(isSilent);
      return { processed: 0, failed: isSilent ? 0 : 1 };
    }
    const total = { processed: 0, failed: 0 };
    let isSilent = false;
    let wasChanged = false;
    for (const item of this.stuckLast(items.value, keyOf)) {
      const key = keyOf(item);
      if (wasChanged) await this.deps.pause();
      wasChanged = false;
      const { processed, failed } = await job.forEach(
        [item],
        async (it, uow) => {
          const res = await step(it, uow);
          this.stuck.delete(key);
          if (res.ok) {
            wasChanged = res.value;
            return ok();
          }
          isSilent = PolisWalk.isSilence(res.error);
          return isSilent ? ok() : res;
        },
      );
      total.processed += wasChanged ? processed : 0;
      total.failed += failed;
      if (isSilent) {
        this.stuck.add(key);
        total.failed++;
        break;
      }
    }
    this.note(isSilent);
    return total;
  }

  private stuckLast<T>(items: readonly T[], keyOf: Walk<T>['keyOf']): T[] {
    const order = [...this.stuck];
    // Кто не молчал, у того -1; равные остаются в прежнем порядке
    return items.toSorted(
      (a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)),
    );
  }

  private note(isSilent: boolean): void {
    if (isSilent && !this.isSilenceTold) {
      const text = `polis не отвечает: ${this.later}`;
      this.deps.app.logger.warn(this.name, text);
    }
    this.isSilenceTold = isSilent;
  }

  private static isSilence({ code }: DomainError): boolean {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code;
  }
}
