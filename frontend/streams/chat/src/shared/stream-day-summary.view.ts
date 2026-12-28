import { CountedNoun, ProgramTitle, RowLabel } from '@o-scl/fe-app';
import { DayWorkWords } from '@o-scl/fe-learning-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { type DayWork, StreamDaySummaryNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/** Предел названия в строке: 30 строк должны уместиться в сообщение (CH-01). */
const TITLE_LIMIT = 40;

/**
 * «📊 Поток «…» — итог дня» ментору: кто занимался и чем, ниже — вчерашнее
 * после прошлой сводки. О незанимавшихся поимённо не говорим.
 */
export const StreamDaySummaryView = NotificationPresenter.for(
  StreamDaySummaryNotificationDef,
  (data) => {
    const lines = [
      `📊 Поток «${data.streamTitle}» — итог дня, ${LocalZone.longDay(data.day)}`,
      data.studied === 0
        ? 'Сегодня никто не занимался.'
        : `${StreamDaySummaryLines.studied(data.studied)} из ${data.total}:`,
      ...data.today.map(({ name, work }) =>
        StreamDaySummaryLines.row(name, StreamDaySummaryLines.work(work)),
      ),
      ...StreamDaySummaryLines.rest(data.todayRest),
    ];
    const [first] = data.yesterday;
    if (first === undefined && data.yesterdayRest > 0) {
      lines.push(
        '',
        `О вчерашнем не поместилось строк: ${data.yesterdayRest}.`,
      );
    }
    if (first !== undefined) {
      lines.push(
        '',
        `${DayWorkWords.yesterdayWhen(first.yesterday)}:`,
        ...data.yesterday.map(({ name, yesterday }) =>
          StreamDaySummaryLines.row(
            name,
            DayWorkWords.yesterdayAmount(yesterday),
          ),
        ),
        ...StreamDaySummaryLines.rest(data.yesterdayRest),
      );
    }
    return lines.join('\n');
  },
);

/** Строки сводки ментору. */
class StreamDaySummaryLines {
  private constructor() {}

  /** «Занимались 3», «Занимался 21». */
  static studied(count: number): string {
    const one = new Intl.PluralRules('ru-RU').select(count) === 'one';
    return `${one ? 'Занимался' : 'Занимались'} ${count}`;
  }

  static row(name: string | undefined, text: string): string {
    return `• ${RowLabel.fit(name ?? 'Студент')} — ${text}`;
  }

  static rest(count: number): string[] {
    return count === 0 ? [] : [`и ещё ${count}`];
  }

  /**
   * «14 шагов, закончен урок «Массивы»»: законченное важнее урока, на котором
   * остановились, проект — важнее урока.
   */
  static work(work: DayWork): string {
    const { steps, minutes, lesson } = work;
    // Время ментору — только когда шагов нет: иначе строка не о чем
    const amount = DayWorkWords.amount({
      steps,
      minutes: steps === 0 ? minutes : 0,
    });
    const done =
      StreamDaySummaryLines.finished('проект', work.projects.finished) ??
      StreamDaySummaryLines.finished('урок', work.lessons.finished) ??
      (lesson === undefined
        ? undefined
        : `урок ${StreamDaySummaryLines.title(lesson)}`);
    return done === undefined ? amount : `${amount}, ${done}`;
  }

  private static finished(
    noun: 'урок' | 'проект',
    titles: readonly string[],
  ): string | undefined {
    const [first] = titles;
    if (first === undefined) return undefined;
    if (titles.length === 1) {
      return `закончен ${noun} ${StreamDaySummaryLines.title(first)}`;
    }
    const nouns = noun === 'урок' ? CountedNoun.LESSONS : CountedNoun.PROJECTS;
    return `закончено ${nouns.text(titles.length)}`;
  }

  private static title(title: string): string {
    return `«${ProgramTitle.fit(title, TITLE_LIMIT)}»`;
  }
}
