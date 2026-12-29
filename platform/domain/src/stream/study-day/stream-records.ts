import type {
  OwnRecords,
  ReportEntry,
  ReportLine,
} from './stream-records.types';

/**
 * Итоги потока из «Отчётности» для ментора: общие отчёты, свежие сверху.
 * Записи о людях — отчёты, задачи, работа с агентом — пропускаются: стереть их
 * ментор не может, а итог потока среди них теряется. Стереть можно только итог
 * дня, записанный самой школой: у него выведенный школой id.
 *
 * @see ./stream-records.test.ts
 */
export class StreamRecords {
  constructor(private readonly own: OwnRecords) {}

  /** `entries` — в порядке polis: от ранних к поздним. */
  lines(entries: readonly ReportEntry[]): ReportLine[] {
    return entries
      .filter((it) => it.kind === 'report' && it.person === undefined)
      .map((it) => this.row(it))
      .reverse();
  }

  private row(entry: ReportEntry): ReportLine {
    const { id, day, app, words, erasedAt } = entry;
    const isDayTotal = id === this.own.ownId(day);
    const state = this.state(entry, isDayTotal);
    return {
      id,
      day,
      // У итога дня автора нет: это школа
      ...(isDayTotal || app === undefined ? {} : { author: app }),
      state,
      ...(words === undefined || erasedAt !== undefined
        ? {}
        : { text: words.text }),
      canErase: isDayTotal && state === 'shown',
    };
  }

  private state(entry: ReportEntry, isDayTotal: boolean): ReportLine['state'] {
    if (entry.erasedAt !== undefined) return 'erased';
    return isDayTotal && this.own.askedDays.has(entry.day)
      ? 'erasing'
      : 'shown';
  }
}
