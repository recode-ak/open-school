import { WeekSummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { SessionTexts } from '../shared/session-texts';
import { WeekWorkWords } from '../shared/week-work-words';

type Data = NotificationDataOf<typeof WeekSummaryNotificationDef>;

/**
 * «📊 Итог недели» студенту: что закончено, шаги за эту и прошлую неделю,
 * учебные дни и время, где он теперь. Данных нет — раздела нет, без нулей и
 * упрёков.
 *
 * @see ./week-summary.view.test.ts
 */
export const WeekSummaryView = NotificationPresenter.for(
  WeekSummaryNotificationDef,
  (data) =>
    [
      WeekWorkWords.head(data),
      WeekSummarySections.finished(data),
      WeekSummarySections.steps(data),
      WeekSummarySections.effort(data),
    ]
      .filter((section) => section.length > 0)
      .map((section) => section.join('\n'))
      .join('\n\n'),
);

/** Разделы сводки студенту построчно; сказать нечего — раздел пуст. */
class WeekSummarySections {
  private constructor() {}

  static finished({
    projects,
    finishedProjects,
    finishedLessons,
  }: Data): string[] {
    const finished = [
      ...finishedProjects.map(
        ({ number, title }) =>
          `- закончен проект ${number}/${projects} «${title}»`,
      ),
      ...(finishedLessons === 0
        ? []
        : [`- закончено уроков: ${finishedLessons}`]),
    ];
    return finished.length === 0 ? [] : ['За неделю:', ...finished];
  }

  static steps({ steps, stepsBefore = 0 }: Data): string[] {
    if (steps === 0) return [];
    return [
      'Шагов:',
      `- за эту неделю: ${steps}`,
      ...(stepsBefore === 0 ? [] : [`- за прошлую: ${stepsBefore}`]),
    ];
  }

  static effort({ days, minutes, place }: Data): string[] {
    const time =
      minutes === 0 ? '' : `, время ${SessionTexts.duration(minutes)}`;
    return [
      `Учебных дней: ${days}${time}`,
      ...(place === undefined ? [] : [WeekSummarySections.now(place)]),
    ];
  }

  private static now(place: NonNullable<Data['place']>): string {
    const where = `Сейчас: ${WeekWorkWords.place(place)}`;
    return place.status === 'lesson'
      ? `${where} «${place.lessonTitle}»`
      : where;
  }
}
