import {
  GetReportingMarkUcDef,
  SetReportingMarkUcDef,
} from '@o-scl/domain/reports/contract';
import type { CallReports, ReportingMarks } from './study-past.types';

/**
 * Метки отчётности polis. Отказ — ошибка, а не «метки нет»: иначе `mark`
 * поставил бы её вслепую.
 *
 * @see ./polis-marks.test.ts
 */
export class PolisMarks implements ReportingMarks {
  constructor(private readonly call: CallReports) {}

  async active(polisId: string): Promise<string | undefined> {
    const res = await this.call(GetReportingMarkUcDef, { polisId });
    if (!res.ok) throw PolisMarks.refused(polisId, res.error.code);
    return res.value.active?.mark;
  }

  async setAuto(polisId: string): Promise<void> {
    const input = { polisId, mark: 'auto' as const };
    const res = await this.call(SetReportingMarkUcDef, input);
    if (!res.ok) throw PolisMarks.refused(polisId, res.error.code);
  }

  private static refused(polisId: string, code: string): Error {
    return new Error(`Метка отчётности, полис ${polisId}: ${code}`);
  }
}
