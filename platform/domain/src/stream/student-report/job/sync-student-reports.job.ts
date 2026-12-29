import { JobDef } from 'dmg-core';
import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '../../../reports/contract';
import { MINUTE_MS } from '../../student/student.types';
import {
  REPORT_INTERVAL_MINUTES,
  REPORT_RETRY_DAYS,
} from '../../study-day/study-day.const';
import { StudentReportArDef } from '../student-report.ar';

/**
 * Записи о днях студентов в «Отчётности» polis: после полуночи пишет о
 * вчерашнем дне в цель каждого учебного проекта, где сделаны шаги, и в цель
 * студента, повторяет неподтверждённое. Отдельно от итога потока: его сбой студентов не держит, и
 * наоборот. Доводит и просьбы стереть, которые оставила `v0.39.0`; новых школа
 * не берёт (D-DEBT-61).
 */
export const SyncStudentReportsJobDef = JobDef.define({
  name: 'syncStudentReports',
  label: 'Записать дни студентов в polis',
  description: `Раз в 10 минут: вчерашний день студента — по записи в цель каждого учебного проекта, где он сделал шаги, и одна, с минутами дня, — в цель студента; конец урока ещё ждёт polis — запись ждёт его до конца следующего дня; начатое и не подтверждённое — повтор, не старше ${REPORT_RETRY_DAYS} дней, потом пропуск с записью в журнал; просьбы стереть, оставленные v0.39.0, — стирание.`,
  schedule: {
    kind: 'interval',
    intervalMs: REPORT_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudentReportArDef],
  calls: [RecordAppReportUcDef, EraseReportUcDef],
  emits: [],
});
