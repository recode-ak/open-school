import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import type { JobReport, JobRun, UnitOfWork } from 'dmg-core/app';
import type { PeerReviewDeps } from '../peer-review.module';

/** Шаг обхода; ответ — изменил ли он что-нибудь. */
type Step<T> = (
  item: T,
  uow: UnitOfWork,
) => Promise<Result<boolean, DomainError>>;

/**
 * Обход кругов заданием. Одному polis не ответил — не ответит и остальным:
 * прогон кончается без сбоя, продолжит следующий, а в журнал — одна строка за всё
 * молчание. Другой отказ — сбой одной записи. Между изменёнными кругами —
 * передышка: каждая запись занимает у polis файл целиком.
 *
 * Держит память о молчании, поэтому у задания он один на все прогоны.
 *
 * @see ./polis-walk.test.ts
 */
export class PolisWalk {
  private isSilenceTold = false;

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
    step: Step<T>,
  ): Promise<JobReport> {
    if (!items.ok) {
      const isSilent = PolisWalk.isSilence(items.error);
      this.note(isSilent);
      return { processed: 0, failed: isSilent ? 0 : 1 };
    }
    const total = { processed: 0, failed: 0 };
    let isSilent = false;
    let wasChanged = false;
    for (const item of items.value) {
      if (wasChanged) await this.deps.pause();
      wasChanged = false;
      const { processed, failed } = await job.forEach(
        [item],
        async (it, uow) => {
          const res = await step(it, uow);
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
      if (isSilent) break;
    }
    this.note(isSilent);
    return total;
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
