import { CountedNoun } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { DaySummaryNotificationDef, type DayWork } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { DayWorkWords } from '../shared/day-work-words';

/**
 * «📊 Поток «…» — твой итог дня» студенту: сколько сделано, что закончено и
 * начато, своё среднее и вчерашнее после прошлой сводки. Поток в шапке — у
 * человека их может быть два, и сводка на каждый своя. Строки без данных нет — без «0 шагов» и
 * упрёков.
 */
export const DaySummaryView = NotificationPresenter.for(
  DaySummaryNotificationDef,
  ({ streamTitle, day, work, average, yesterday }) =>
    [
      `📊 Поток «${streamTitle}» — твой итог дня, ${LocalZone.longDay(day)}`,
      ...(work === undefined ? [] : DaySummaryLines.work(work)),
      ...(average === undefined
        ? []
        : [
            `В среднем у тебя за день занятий — ${CountedNoun.STEPS.text(average)}.`,
          ]),
      ...(yesterday === undefined ? [] : [DayWorkWords.yesterday(yesterday)]),
    ].join('\n'),
);

/** Строки о сегодняшней работе. */
class DaySummaryLines {
  private constructor() {}

  static work(work: DayWork): string[] {
    const amount = DayWorkWords.amount(work);
    if (work.steps === 0) {
      const lesson =
        work.lesson === undefined
          ? ''
          : `, ${DaySummaryLines.open(work.lesson)}`;
      return [`${DaySummaryLines.capital(amount)}${lesson}.`];
    }
    const changed = [
      DayWorkWords.changed('урок', work.lessons),
      DayWorkWords.changed('проект', work.projects),
    ].filter((line) => line !== undefined);
    if (changed.length === 0 && work.lesson !== undefined) {
      changed.push(
        `${DaySummaryLines.capital(DaySummaryLines.open(work.lesson))}.`,
      );
    }
    return [`${amount}.`, ...changed];
  }

  private static open(lesson: string): string {
    return `урок «${lesson}» ещё не закончен`;
  }

  private static capital(text: string): string {
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  }
}
