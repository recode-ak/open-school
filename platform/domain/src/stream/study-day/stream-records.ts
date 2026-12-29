import {
  type OwnRecords,
  RECORD_KINDS,
  type ReportEntry,
  type ReportLine,
} from './stream-records.types';

type Kind = ReportLine['kind'];

/**
 * Записи полиса потока из «Отчётности» для ментора: незнакомые виды
 * пропускаются, свежие сверху. Стереть можно только итог дня, записанный самой
 * школой: у него выведенный школой id.
 *
 * @see ./stream-records.test.ts
 */
export class StreamRecords {
  constructor(private readonly own: OwnRecords) {}

  /** `entries` — в порядке polis: от ранних к поздним. */
  lines(entries: readonly ReportEntry[]): ReportLine[] {
    return entries
      .flatMap((entry) => {
        const kind = this.kindOf(entry);
        return kind ? [this.row(entry, kind)] : [];
      })
      .reverse();
  }

  private kindOf({ kind }: ReportEntry): Kind | undefined {
    return RECORD_KINDS.find((known) => known === kind);
  }

  private row(entry: ReportEntry, kind: Kind): ReportLine {
    const { id, day } = entry;
    // Итог дня школы: её приложение и выведенный ею id
    const isDayTotal = entry.app !== undefined && id === this.own.ownId(day);
    const state = this.state(entry, kind, isDayTotal);
    // У итога дня автора нет: это школа
    const author = isDayTotal
      ? undefined
      : (entry.person?.name ?? entry.by?.name ?? entry.app);
    const text = entry.words?.text ?? entry.work?.topic ?? entry.task?.text;
    return {
      id,
      day,
      kind,
      ...(author === undefined ? {} : { author }),
      state,
      dayTotal: isDayTotal,
      ...(text === undefined || entry.erasedAt !== undefined ? {} : { text }),
      canErase: isDayTotal && state === 'shown',
    };
  }

  private state(
    entry: ReportEntry,
    kind: Kind,
    isDayTotal: boolean,
  ): ReportLine['state'] {
    if (entry.erasedAt !== undefined) {
      return kind === 'work' ? 'hidden' : 'erased';
    }
    return isDayTotal && this.own.askedDays.has(entry.day)
      ? 'erasing'
      : 'shown';
  }
}
