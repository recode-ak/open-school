import { JobDef } from 'dmg-core';
import { RecordAppWeekUcDef } from '../../../reports/contract';
import { MINUTE_MS } from '../../student/student.types';
import { REPORT_INTERVAL_MINUTES } from '../../study-day/study-day.const';
import { StudentReportArDef } from '../student-report.ar';

/**
 * Записи о неделях студентов в «Отчётности» polis: с понедельника 0:00 — о
 * прошедшей неделе в цель каждого учебного проекта, где сделаны шаги, и в цель
 * студента. Отдельно от дней и от недели группы: сбой одних не держит других.
 */
export const SyncStudentWeeksJobDef = JobDef.define({
  name: 'syncStudentWeeks',
  label: 'Записать недели студентов в polis',
  description:
    'Раз в 10 минут: прошедшая неделя студента — по записи в цель каждого учебного проекта, где он сделал шаги, и одна в цель студента, без минут; конец урока ещё ждёт polis — запись ждёт его до конца понедельника; начатое и не подтверждённое — повтор до следующего понедельника, потом пропуск с записью в журнал.',
  schedule: {
    kind: 'interval',
    intervalMs: REPORT_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudentReportArDef],
  calls: [RecordAppWeekUcDef],
  emits: [],
});
