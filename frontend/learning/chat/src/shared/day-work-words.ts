import { CountedNoun } from '@o-scl/fe-app';
import type { DayWork, DayWorkYesterday } from '@o-scl/ui';
import { SessionTexts } from './session-texts';

type Effort = Pick<DayWork, 'steps' | 'minutes'>;

/** Что заканчивают и начинают: единственное число → множественное. */
const NOUNS = { урок: 'уроки', проект: 'проекты' } as const;

/** Сколько названий помещается в перечень: дальше — «и ещё N». */
const LISTED_TITLES = 3;

/**
 * Слова о сделанном за день — для сводок студенту и ментору. Форма безличная:
 * пола человека школа не знает.
 *
 * @see ./day-work-words.test.ts
 */
export class DayWorkWords {
  private constructor() {}

  /** «14 шагов, 1 ч 40 мин», «6 шагов», «занятие 40 мин». */
  static amount({ steps, minutes }: Effort): string {
    if (steps === 0) return `занятие ${SessionTexts.duration(minutes)}`;
    const count = CountedNoun.STEPS.text(steps);
    return minutes === 0
      ? count
      : `${count}, ${SessionTexts.duration(minutes)}`;
  }

  /** Когда было вчерашнее: день целиком или только после сводки. */
  static yesterdayWhen({ part }: DayWorkYesterday): string {
    return part === 'whole' ? 'Вчера' : 'Вчера после 22:00';
  }

  /** «12 шагов», «ещё 4 шага», «занятие 25 мин», «ещё 25 мин». */
  static yesterdayAmount({ part, steps, minutes }: DayWorkYesterday): string {
    const more = part === 'more';
    if (steps > 0)
      return `${more ? 'ещё ' : ''}${CountedNoun.STEPS.text(steps)}`;
    return `${more ? 'ещё' : 'занятие'} ${SessionTexts.duration(minutes)}`;
  }

  /** Строка студенту: «Вчера после 22:00 — ещё 4 шага.». */
  static yesterday(work: DayWorkYesterday): string {
    return `${DayWorkWords.yesterdayWhen(work)} — ${DayWorkWords.yesterdayAmount(work)}.`;
  }

  /**
   * «Закончен урок «Массивы», начат «Объекты».», «Закончен проект «А», начат
   * проект «Б».»; ни то ни другое — `undefined`.
   */
  static changed(
    noun: keyof typeof NOUNS,
    { finished, started }: DayWork['lessons'],
  ): string | undefined {
    const clause = (one: string, many: string, titles: readonly string[]) => ({
      verb: titles.length === 1 ? one : many,
      noun: titles.length === 1 ? noun : NOUNS[noun],
      list: DayWorkWords.list(titles),
    });
    if (finished.length === 0) {
      if (started.length === 0) return undefined;
      const start = clause('Начат', 'Начаты', started);
      return `${start.verb} ${start.noun} ${start.list}.`;
    }
    const end = clause('Закончен', 'Закончены', finished);
    const start = clause('начат', 'начаты', started);
    // Урок после урока понятен без слова, начатый проект называем проектом
    const named = noun === 'проект' ? `${start.noun} ` : '';
    const tail =
      started.length === 0 ? '' : `, ${start.verb} ${named}${start.list}`;
    return `${end.verb} ${end.noun} ${end.list}${tail}.`;
  }

  /** «А» и «Б»; больше трёх — «А», «Б», «В» и ещё 2. */
  private static list(titles: readonly string[]): string {
    const quoted = titles.map((title) => `«${title}»`);
    const rest = quoted.length - LISTED_TITLES;
    const [last, ...others] =
      rest > 0
        ? [`ещё ${rest}`, ...quoted.slice(0, LISTED_TITLES)]
        : [quoted.at(-1) ?? '', ...quoted.slice(0, -1)];
    return others.length === 0 ? last : `${others.join(', ')} и ${last}`;
  }
}
