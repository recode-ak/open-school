import type { Standing } from '@o-scl/domain/stream/contract';
import type { LegendItem } from './standing-marks.types';

/** Значки положений в порядке легенды: от внимания к выбывшим. */
const MARKS: Readonly<Record<Standing, string>> = {
  critical: '🛑',
  awaiting_outcome: '⏳',
  lagging: '⚠️',
  on_track: '🏃',
  paused: '⏸',
  passed: '✅',
  not_mastered: '🟡',
  unfinished: '❌',
  left: '🚫',
};

/** Положения в порядке легенды. */
const ORDER = Object.keys(MARKS) as readonly Standing[];

/**
 * Значки положения студента в списке потока и выбор значков легенды. Положение
 * приходит из домена, класс только подбирает значок; слова легенды — дело
 * представления канала.
 */
export class StandingMarks {
  private constructor() {}

  /** Значок строки списка. */
  static mark(standing: Standing): string {
    return MARKS[standing];
  }

  /** Значки показанных положений без повторов в порядке таблицы; положений нет — пусто. */
  static legend(shown: readonly Standing[]): LegendItem[] {
    return ORDER.filter((standing) => shown.includes(standing)).map(
      (standing) => ({ mark: MARKS[standing], standing }),
    );
  }
}
