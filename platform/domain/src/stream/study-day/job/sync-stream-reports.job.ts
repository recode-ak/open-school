import { JobDef } from 'dmg-core';
import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '../../../reports/contract';
import { MINUTE_MS } from '../../student/student.types';
import { StudyDayArDef } from '../study-day.ar';
import { REPORT_INTERVAL_MINUTES, REPORT_RETRY_DAYS } from '../study-day.const';

/**
 * Записи о днях в «Отчётности» polis: после полуночи пишет итог вчерашнего дня
 * каждого потока, где занимались, повторяет неподтверждённое и стирает по
 * просьбе ментора. Порядок — «начато» у школы, запись в polis, подтверждение.
 */
export const SyncStreamReportsJobDef = JobDef.define({
  name: 'syncStreamReports',
  label: 'Записать итоги дня в polis',
  description: `Раз в 10 минут: итог вчерашнего дня потока — в полис потока, если кто-то занимался; начатое и не подтверждённое — повтор, не старше ${REPORT_RETRY_DAYS} дней, потом пропуск с записью в журнал; просьбы ментора стереть — стирание.`,
  schedule: {
    kind: 'interval',
    intervalMs: REPORT_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  calls: [RecordAppReportUcDef, EraseReportUcDef],
  emits: [],
});
