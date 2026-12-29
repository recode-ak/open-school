import { DaySummaryNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { DayWorkWords } from '../shared/day-work-words';
import { SessionTexts } from '../shared/session-texts';

/**
 * «📊 Итог дня» студенту: что закончено и начато, шаги сегодня, вчера и
 * обычно, время. Поток в шапке — у человека их может быть два, и сводка на
 * каждый своя. Разделы разделены пустой строкой; данных нет — раздела нет, без
 * «0 шагов» и упрёков.
 */
export const DaySummaryView = NotificationPresenter.for(
  DaySummaryNotificationDef,
  ({ streamTitle, day, work, average, yesterday }) => {
    const changes = DayWorkWords.changes(work);
    const steps = [
      `сегодня: ${work.steps}`,
      ...(yesterday === undefined ? [] : [`вчера: ${yesterday}`]),
      ...(average === undefined
        ? []
        : [`в среднем за учебный день: ${average}`]),
    ];
    return [
      DayWorkWords.head(day, streamTitle),
      changes.length === 0 ? [] : ['Сегодня:', ...changes.map(item)],
      work.steps === 0 ? [] : ['Шагов:', ...steps.map(item)],
      work.minutes === 0
        ? []
        : [`Время: ${SessionTexts.duration(work.minutes)}`],
    ]
      .filter((section) => section.length > 0)
      .map((section) => section.join('\n'))
      .join('\n\n');
  },
);

// Свободная функция: один знак перечня на два раздела этого вида
const item = (text: string) => `- ${text}`;
