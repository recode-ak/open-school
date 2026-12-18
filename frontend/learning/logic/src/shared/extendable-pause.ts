import type { PauseState } from '@o-scl/domain/stream/contract';
import type { ExtendablePauseView } from './extendable-pause.types';

/**
 * Какую паузу продлевает «⏸ Продлить паузу» — одно правило экранов учёбы
 * (хаб, экран срока): при `offer: 'extend'` идущая, иначе последняя — она
 * кончилась сегодня (сроком или занятием; правило дня — у домена, в `offer`).
 */
export class ExtendablePause {
  private constructor() {}

  /** Продлеваемая пауза; нет — продлевать нечего. */
  static of(pause: PauseState): ExtendablePauseView | undefined {
    if (pause.offer !== 'extend') return undefined;
    const { current, last } = pause;
    if (current !== undefined) {
      return { lastDay: current.lastDay, until: current.until };
    }
    if (last === undefined) return undefined;
    const ended = last.endedBy === 'study' ? 'study' : 'term';
    return { ended, lastDay: last.lastDay, until: last.until };
  }
}
