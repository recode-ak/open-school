import type { PausesCount } from './pauses-in-stream.types';

/**
 * Строка пауз в потоке — одна на все места, где о паузах студента читает
 * ментор: задача «не занимается», сообщение о паузе, карточка студента и
 * «Мой прогресс» (SC-6, SC-10, SC-12). Показывать ли строку, решает место.
 */
export class PausesInStream {
  private constructor() {}

  /** «⏸ Паузы в потоке: N, использ. M дн. из S» — взятые дни, идущая целиком. */
  static line({ count, days, termDays }: PausesCount): string {
    return `⏸ Паузы в потоке: ${count}, использ. ${days} дн. из ${termDays}`;
  }
}
