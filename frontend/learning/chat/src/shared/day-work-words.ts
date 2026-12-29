import { CountedNoun } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import type { DaySummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { SessionTexts } from './session-texts';

type Work = NotificationDataOf<typeof DaySummaryNotificationDef>['work'];

/** Что заканчивают и начинают: единственное число → множественное. */
const NOUNS = { урок: 'уроки', проект: 'проекты' } as const;
const VERBS = {
  finished: ['закончен', 'закончены'],
  started: ['начат', 'начаты'],
} as const;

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

  /** Шапка сводки: что это, за какой день и о каком потоке. */
  static head(day: string, streamTitle: string): string[] {
    return [
      '📊 Итог дня',
      '',
      `Дата: ${LocalZone.longDay(day)}`,
      `Поток: «${streamTitle}»`,
    ];
  }

  /** «14 шагов, 1 ч 40 мин», «6 шагов», «без шагов, 40 мин». */
  static amount({ steps, minutes }: Pick<Work, 'steps' | 'minutes'>): string {
    const count = steps === 0 ? 'без шагов' : CountedNoun.STEPS.text(steps);
    return minutes === 0
      ? count
      : `${count}, ${SessionTexts.duration(minutes)}`;
  }

  /**
   * «закончен урок «Массивы»», «начаты уроки «А» и «Б»» — по строке на
   * перемену; перемен нет — урок, который идёт.
   */
  static changes({
    lessons,
    projects,
    lesson,
  }: Pick<Work, 'lessons' | 'projects' | 'lesson'>): string[] {
    const changes = [
      DayWorkWords.change('finished', 'проект', projects),
      DayWorkWords.change('finished', 'урок', lessons),
      DayWorkWords.change('started', 'проект', projects),
      DayWorkWords.change('started', 'урок', lessons),
    ].flat();
    if (changes.length > 0 || lesson === undefined) return changes;
    return [`идёт урок «${lesson}»`];
  }

  private static change(
    what: keyof typeof VERBS,
    noun: keyof typeof NOUNS,
    titles: Work['lessons'],
  ): string[] {
    const changed = titles[what];
    if (changed.length === 0) return [];
    const [one, many] = VERBS[what];
    const named =
      changed.length === 1 ? `${one} ${noun}` : `${many} ${NOUNS[noun]}`;
    return [`${named} ${DayWorkWords.list(changed)}`];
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
