import {
  type FateKey,
  MissedWindowsDqs,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import type { JobReport, JobRun } from 'dmg-core/app';
import type { PolisWalk } from './polis-walk';
import type { RoundOpeningResult } from './round-opening';

/** Чем спрашивает и открывает тот, кто зовёт: у каждого прогона своя цепочка. */
type Port = {
  endings(
    since: Timestamp,
  ): Promise<Result<readonly StudyEnding[], DomainError>>;
  open(
    ending: StudyEnding,
    at: Timestamp,
  ): Promise<Result<RoundOpeningResult, DomainError>>;
};

/**
 * Круги отзывов, которых не открыла реакция: polis молчал или процесс упал. К
 * судьбе студента ещё не подключён. Есть ли круг, знает только polis, поэтому
 * спрашивает его `open`, а окончательный ответ помнит до перезапуска: иначе
 * каждый прогон переспрашивал бы обо всех за три дня.
 *
 * Держит память, поэтому у задания он один на все прогоны.
 *
 * @see ./missed-rounds.test.ts
 */
export class MissedRounds {
  private readonly known = new Set<string>();

  constructor(
    private readonly walk: PolisWalk,
    /** Потока больше нет: спрашивать некого, круга не будет. */
    private readonly onNoStream: (key: FateKey) => void,
  ) {}

  async open(job: JobRun, at: Timestamp, port: Port): Promise<JobReport> {
    const endings = await port.endings(MissedWindowsDqs.since(at));
    const unknown = endings.ok
      ? ok(endings.value.filter((it) => !this.known.has(MissedRounds.key(it))))
      : endings;
    return this.walk.over(job, unknown, {
      keyOf: MissedRounds.key,
      step: async (ending) => {
        const res = await port.open(ending, at);
        if (!res.ok) return res;
        // Вернувшийся может уйти снова, остальное уже не изменится
        if (res.value !== 'returned') this.known.add(MissedRounds.key(ending));
        if (res.value === 'no_stream') {
          this.onNoStream(StudentFateDqs.keyOf(ending));
        }
        return ok(res.value === 'opened');
      },
    });
  }

  private static key(ending: StudyEnding): string {
    const { scopeId, subjectId, fateKind } = StudentFateDqs.keyOf(ending);
    return `${scopeId}:${subjectId}:${fateKind}`;
  }
}
