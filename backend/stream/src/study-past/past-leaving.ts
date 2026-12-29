import { LeavingWords, type StudentAr } from '@o-scl/domain/stream';
import type { AbandonCause } from '@o-scl/domain/stream/contract';

/**
 * Последний уход студента, как его помнит школа. Прошлые уходы polis получил
 * без основания, и живые правила сказали бы обо всех одно: «Участие в потоке
 * закончено». Причина лежит в самой записи.
 */
export class PastLeaving {
  /** Что сказали о том же уходе живые правила: с этого начинается причина. */
  private readonly general: string;
  /** Живые правила причину знали: их слова точнее. */
  private readonly isExact: boolean;
  /** Нет — причина не записана. */
  readonly cause: AbandonCause | undefined;

  /** `written` — причина в записи; она всегда о последнем уходе. */
  constructor(student: StudentAr, written: AbandonCause | undefined) {
    const { by, idleDays } = student.stays().at(-1)?.gone ?? {
      by: 'unknown' as const,
    };
    this.general = new LeavingWords({
      by,
      ...(idleDays !== undefined && { idleDays }),
    }).text();
    const isIdle = idleDays !== undefined;
    const known = isIdle ? 'inactivity' : written;
    this.cause = by === 'self' ? 'voluntary' : known;
    this.isExact = by === 'self' || isIdle;
  }

  /** Причина остановки цели: начало — о прошлом, счёт уроков — прежний. */
  reason(said: string): string {
    if (this.isExact || this.cause === undefined) return said;
    return `${PastLeaving.words(this.cause)}${said.slice(this.general.length)}`;
  }

  private static words(cause: AbandonCause): string {
    // Сколько дней — запись не хранит
    if (cause === 'inactivity') return 'Долго без занятий';
    const by = cause === 'voluntary' ? 'self' : 'mentor';
    return new LeavingWords({ by }).text();
  }
}
