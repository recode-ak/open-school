import type {
  DayReport,
  DayReportStatus,
  ReportSettlement,
} from './study-day.types';

/**
 * Отметка школы о своей записи в polis: что с ней и что из этого следует.
 * Состояния не меняет — отдаёт новое; `undefined` — менять нечего.
 *
 * @see ./study-day.ar.test.ts — переходы
 */
export class ReportMark {
  constructor(private readonly report: DayReport | undefined) {}

  status(): DayReportStatus | undefined {
    return this.report?.status;
  }

  /** Ждёт ли действия школы: начата или просят стереть. */
  isAwaiting(): boolean {
    const status = this.status();
    return status === 'pending' || status === 'erasing';
  }

  /** Школа начинает писать; отметка уже есть — менять нечего. */
  begun(): DayReport | undefined {
    return this.report === undefined ? { status: 'pending' } : undefined;
  }

  /**
   * Ответ polis: на начатую запись или на стирание (`erased`). Пока просят
   * стереть, ответ о записи просьбу не затирает.
   */
  settled(settlement: ReportSettlement): DayReport | undefined {
    const status = this.status();
    const awaits =
      status === 'pending' || (status === 'erasing' && settlement === 'erased');
    return awaits ? { ...this.report, status: settlement } : undefined;
  }

  /** Просьба стереть; отметка потеряна — всё равно принята: запись в polis. */
  asked(by: string): DayReport | undefined {
    const status = this.status();
    return status === 'erasing' || status === 'erased'
      ? undefined
      : { status: 'erasing', askedBy: by };
  }
}
