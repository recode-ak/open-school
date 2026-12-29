import { ProgramTitle, RowLabel } from '@o-scl/fe-app';
import { DayWorkWords } from '@o-scl/fe-learning-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { StreamDaySummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RowsWithRest } from './rows-with-rest';

type Data = NotificationDataOf<typeof StreamDaySummaryNotificationDef>;
type Studied = Data['studied'][number];
type Absent = Data['absent'][number];
type Place = NonNullable<Studied['place']>;

/** Предел текста сообщения Telegram (CH-01). */
const MESSAGE_LIMIT = 4096;
/** Предел названия урока в строке: на человека — не больше двух строк. */
const TITLE_LIMIT = 40;

/**
 * «📊 Итог дня» ментору: занимавшиеся — сколько сделали и где они, остальные —
 * где остановились и когда был последний шаг. Разделы и люди разделены пустой
 * строкой; не поместились все — в конце списка «и ещё N».
 */
export const StreamDaySummaryView = NotificationPresenter.for(
  StreamDaySummaryNotificationDef,
  ({ streamTitle, day, total, studiedYesterday, studied, absent }) => {
    const head = [
      ...DayWorkWords.head(day, streamTitle),
      `Занимались: ${studied.length} из ${total}, вчера — ${studiedYesterday}`,
    ].join('\n');
    const present = new RowsWithRest(
      studied.map(StreamDaySummaryLines.studied),
      { separator: '\n\n' },
    );
    const missing = new RowsWithRest(absent.map(StreamDaySummaryLines.absent), {
      title: 'Не занимались:\n',
      separator: '\n',
      mark: '- ',
    });
    const room = MESSAGE_LIMIT - head.length - 2 * '\n\n'.length;
    // Каждому списку — не меньше половины места; чего один не занял — другому
    const missingText = missing.fit(Math.max(room / 2, room - present.length));
    const presentText = present.fit(room - missingText.length);
    return [head, presentText, missingText]
      .filter((section) => section !== '')
      .join('\n\n');
  },
);

/** Строки сводки ментору. */
class StreamDaySummaryLines {
  private constructor() {}

  /** «Айдар — 14 шагов, 1 ч 40 мин», ниже — место и законченное за день. */
  static studied(row: Studied): string {
    const amount = `${StreamDaySummaryLines.name(row)} — ${DayWorkWords.amount(row)}`;
    const { place } = row;
    if (place === undefined) return amount;
    if (place.status === 'programDone') return `${amount}\nПрограмма пройдена`;
    const title = `«${ProgramTitle.fit(place.lessonTitle, TITLE_LIMIT)}»`;
    const finished = StreamDaySummaryLines.finished(row, place.projects);
    return [
      `${amount}\nПроект ${StreamDaySummaryLines.numbers(place)} ${title}`,
      ...finished,
    ].join('. ');
  }

  /** «Тимур — проект 1/6, урок 2/5, последний шаг вчера». */
  static absent({ name, place, lastStep }: Absent): string {
    const who = StreamDaySummaryLines.name({ name });
    if (lastStep === undefined) return `${who} — шагов ещё не было`;
    const { day, isYesterday } = lastStep;
    const when = `последний шаг ${isYesterday ? 'вчера' : LocalZone.longDay(day)}`;
    if (place === undefined) return `${who} — ${when}`;
    const where =
      place.status === 'programDone'
        ? 'программа пройдена'
        : `проект ${StreamDaySummaryLines.numbers(place)}`;
    return `${who} — ${where}, ${when}`;
  }

  private static name({ name }: Pick<Absent, 'name'>): string {
    return RowLabel.fit(name ?? 'Студент');
  }

  /** «2/6, урок 4/8». */
  private static numbers(place: Extract<Place, { status: 'lesson' }>): string {
    return `${place.project}/${place.projects}, урок ${place.lesson}/${place.lessons}`;
  }

  /** Законченный проект важнее уроков: они в нём и есть. */
  private static finished(
    { finishedLessons, finishedProjects }: Studied,
    projects: number,
  ): string[] {
    const [project] = finishedProjects;
    if (project === undefined) {
      return finishedLessons === 0
        ? []
        : [`Закончено уроков: ${finishedLessons}`];
    }
    return finishedProjects.length === 1
      ? [`Закончен проект ${project}/${projects}`]
      : [`Закончено проектов: ${finishedProjects.length}`];
  }
}
