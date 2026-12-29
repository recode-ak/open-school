import { JobDef } from 'dmg-core';
import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '../../../reports/contract';
import { MINUTE_MS } from '../../student/student.types';
import { StudyDayArDef } from '../study-day.ar';
import {
  REPORT_DEADLINE_HOUR,
  REPORT_INTERVAL_MINUTES,
  REPORT_RETRY_DAYS,
} from '../study-day.const';

/**
 * Записи о днях в «Отчётности» polis: после полуночи пишет итог вчерашнего дня
 * каждого потока, где занимались, и повторяет неподтверждённое. Порядок —
 * «начато» у школы, запись в polis, подтверждение. Доводит и просьбы стереть,
 * которые оставила `v0.39.0`; новых школа не берёт (D-DEBT-61).
 */
export const SyncStreamReportsJobDef = JobDef.define({
  name: 'syncStreamReports',
  label: 'Записать итоги дня в polis',
  description: `Раз в 10 минут: итог вчерашнего дня потока, слова и минуты всех вместе, — в полис потока, если кто-то занимался; конец урока ещё ждёт polis — запись ждёт его, но не дольше последнего прогона до ${REPORT_DEADLINE_HOUR}:00; начатое и не подтверждённое — повтор, не старше ${REPORT_RETRY_DAYS} дней, потом пропуск с записью в журнал; просьбы стереть, оставленные v0.39.0, — стирание.`,
  schedule: {
    kind: 'interval',
    intervalMs: REPORT_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  calls: [RecordAppReportUcDef, EraseReportUcDef],
  emits: [],
});
