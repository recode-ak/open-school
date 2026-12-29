import { CountedNoun, RowLabel } from '@o-scl/fe-app';
import { DayWorkWords, WeekWorkWords } from '@o-scl/fe-learning-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { StreamWeekSummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RowsWithRest } from './rows-with-rest';

type Data = NotificationDataOf<typeof StreamWeekSummaryNotificationDef>;
type Studied = Data['others'][number];
type Absent = Data['absent'][number];

/** Предел текста сообщения Telegram (CH-01). */
const MESSAGE_LIMIT = 4096;
const GAP = '\n\n';
const DAYS = CountedNoun.of(['день', 'дня', 'дней']);
const LIST = { separator: '\n', mark: '- ' };

/**
 * «📊 Итог недели» ментору: не учились, слабо, остальные и на паузе — человек
 * в строку. Не поместились все — уступают остальные; у прочих разделов «и ещё
 * N» — только если они не помещаются и без остальных.
 *
 * @see ./stream-week-summary.view.test.ts
 */
export const StreamWeekSummaryView = NotificationPresenter.for(
  StreamWeekSummaryNotificationDef,
  (data) => {
    const { absent, weak, others, paused } = data;
    const head = StreamWeekSummaryLines.head(data);
    const lists = {
      absent: new RowsWithRest(absent.map(StreamWeekSummaryLines.absent), {
        ...LIST,
        title: '🔴 Не учились:\n',
      }),
      weak: new RowsWithRest(weak.map(StreamWeekSummaryLines.studied), {
        ...LIST,
        title: '🟡 Слабо:\n',
      }),
      others: new RowsWithRest(others.map(StreamWeekSummaryLines.studied), {
        ...LIST,
        title: '🟢 Остальные:\n',
      }),
      paused: new RowsWithRest(paused.map(StreamWeekSummaryLines.name), {
        separator: ', ',
        title: '⏸ На паузе: ',
      }),
    };
    // Место раздаётся по важности; каждому следующему оставлено на «и ещё N»
    let room = MESSAGE_LIMIT - head.length;
    for (const list of Object.values(lists)) room -= least(list);
    const placed = (list: RowsWithRest) => {
      const text = list.fit(room + least(list) - GAP.length);
      room += least(list) - (text === '' ? 0 : text.length + GAP.length);
      return text;
    };
    const absentText = placed(lists.absent);
    const weakText = placed(lists.weak);
    const pausedText = placed(lists.paused);
    const othersText = placed(lists.others);
    return [head, absentText, weakText, othersText, pausedText]
      .filter((section) => section !== '')
      .join(GAP);
  },
);

// Свободная функция: место раздела, от которого остался один «и ещё N», —
// нужно только раскладке этого вида
const least = (list: RowsWithRest): number => {
  const text = list.fit(0);
  return text === '' ? 0 : text.length + GAP.length;
};

/** Строки сводки ментору. */
class StreamWeekSummaryLines {
  private constructor() {}

  static head(data: Data): string {
    const { total, studiedBefore, weak, others } = data;
    const before =
      studiedBefore === undefined ? '' : `, неделей раньше — ${studiedBefore}`;
    return [
      ...WeekWorkWords.head(data),
      `Учились: ${weak.length + others.length} из ${total}${before}`,
    ].join('\n');
  }

  /** «Айдар — 32 шага за 4 дня (неделей раньше 21), проект 2/6, урок 1/8». */
  static studied(row: Studied): string {
    const { steps, minutes, days, stepsBefore, place } = row;
    // Время — только тому, у кого шагов нет: иначе строка не влезает в экран
    const amount = DayWorkWords.amount({
      steps,
      minutes: steps === 0 ? minutes : 0,
    });
    const before =
      stepsBefore === undefined ? '' : ` (неделей раньше ${stepsBefore})`;
    return [
      `${StreamWeekSummaryLines.name(row)} — ${amount} за ${DAYS.text(days)}${before}`,
      ...(place === undefined ? [] : [WeekWorkWords.place(place)]),
    ].join(', ');
  }

  /** «Олег — проект 3/6, урок 1/7, последний шаг 12 декабря». */
  static absent({ name, place, lastStepDay }: Absent): string {
    const who = StreamWeekSummaryLines.name({ name });
    if (lastStepDay === undefined) return `${who} — шагов ещё не было`;
    const where = place === undefined ? '' : `${WeekWorkWords.place(place)}, `;
    return `${who} — ${where}последний шаг ${LocalZone.longDay(lastStepDay)}`;
  }

  static name({ name }: Pick<Absent, 'name'>): string {
    return RowLabel.fit(name ?? 'Студент');
  }
}
