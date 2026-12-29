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

  /** Ждёт ли действия школы: начата или ждёт стирания. */
  isAwaiting(): boolean {
    const status = this.status();
    return status === 'pending' || status === 'erasing';
  }

  /** Школа начинает писать; отметка уже есть — менять нечего. */
  begun(): DayReport | undefined {
    return this.report === undefined ? { status: 'pending' } : undefined;
  }

  /**
   * Ответ polis: на начатую запись или на стирание (`erased`). `erasing` ставила
   * `v0.39.0` по просьбе человека: ответ о записи её не затирает (D-DEBT-61).
   */
  settled(settlement: ReportSettlement): DayReport | undefined {
    const status = this.status();
    const awaits =
      status === 'pending' || (status === 'erasing' && settlement === 'erased');
    return awaits ? { ...this.report, status: settlement } : undefined;
  }
}
