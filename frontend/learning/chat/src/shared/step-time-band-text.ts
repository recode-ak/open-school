import { CountedNoun } from '@o-scl/fe-app';

/** Минуты после «до», «меньше»: «до 1 минуты», «до 5 минут». */
const MINUTES_AFTER_TO = CountedNoun.of(['минуты', 'минут', 'минут']);

/** Минуты счётом: «1 минута», «15 минут». */
const MINUTES = CountedNoun.of(['минута', 'минуты', 'минут']);

/** Диапазон времени на шаг, как его отдаёт домен: границы в минутах. */
type Band = { readonly fromMinutes: number; readonly toMinutes?: number };

/**
 * Слова диапазона времени на шаг — факт минутами, без оценки человека:
 * «Меньше минуты», «Меньше 5 минут», «От 1 до 5 минут», «15 минут и больше».
 * Нижняя граница — включительно, верхняя — нет; нижняя 0 — «меньше».
 */
export class StepTimeBandText {
  private constructor(private readonly band: Band) {}

  static of(band: Band): StepTimeBandText {
    return new StepTimeBandText(band);
  }

  /** Подпись строки диапазона. */
  caption(): string {
    const { fromMinutes: from, toMinutes: to } = this.band;
    if (to === undefined) return `${MINUTES.text(from)} и больше`;
    if (from > 0) return `От ${from} до ${MINUTES_AFTER_TO.text(to)}`;
    return to === 1 ? 'Меньше минуты' : `Меньше ${MINUTES_AFTER_TO.text(to)}`;
  }
}
