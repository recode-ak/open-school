import { LocalZone } from '@o-scl/kernel';
import type { WeekSummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';

type Data = NotificationDataOf<typeof WeekSummaryNotificationDef>;

/**
 * Слова о неделе — для сводок студенту и ментору: шапка и место в программе.
 *
 * @see ./week-work-words.test.ts
 */
export class WeekWorkWords {
  private constructor() {}

  /** Шапка сводки: что это, за какую неделю и о каком потоке. */
  static head({
    firstDay,
    lastDay,
    streamTitle,
  }: Pick<Data, 'firstDay' | 'lastDay' | 'streamTitle'>): string[] {
    return [
      '📊 Итог недели',
      '',
      `Неделя: ${WeekWorkWords.span(firstDay, lastDay)}`,
      `Поток: «${streamTitle}»`,
    ];
  }

  /** «проект 2/6, урок 1/8»; программа кончилась — «программа пройдена». */
  static place(place: NonNullable<Data['place']>): string {
    return place.status === 'programDone'
      ? 'программа пройдена'
      : `проект ${place.project}/${place.projects}, урок ${place.lesson}/${place.lessons}`;
  }

  /** «21–27 декабря», через границу месяца — «28 декабря – 3 января». */
  private static span(firstDay: string, lastDay: string): string {
    const last = LocalZone.longDay(lastDay);
    const oneMonth = firstDay.slice(0, 7) === lastDay.slice(0, 7);
    return oneMonth
      ? `${Number(firstDay.slice(8))}–${last}`
      : `${LocalZone.longDay(firstDay)} – ${last}`;
  }
}
