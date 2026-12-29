import { JobDef } from 'dmg-core';
import { RecordAppWeekUcDef } from '../../../reports/contract';
import { MINUTE_MS } from '../../student/student.types';
import { StudyDayArDef } from '../study-day.ar';
import {
  REPORT_DEADLINE_HOUR,
  REPORT_INTERVAL_MINUTES,
} from '../study-day.const';

/**
 * Записи о неделях групп в «Отчётности» polis: с понедельника 0:00 — о
 * прошедшей неделе каждого потока, где занимались, в его полис. Отметка — в
 * записи понедельника (`StudyDayAr`).
 */
export const SyncStreamWeeksJobDef = JobDef.define({
  name: 'syncStreamWeeks',
  label: 'Записать недели групп в polis',
  description: `Раз в 10 минут: прошедшая неделя потока, слова о группе без имён и минут, — в полис потока, если кто-то занимался; никто — строка в журнале; конец урока ещё ждёт polis — запись ждёт его, но не дольше последнего прогона до ${REPORT_DEADLINE_HOUR}:00 понедельника, а писать больше не о чем — строка в журнале и запись после него; начатое и не подтверждённое — повтор до следующего понедельника, потом пропуск с записью в журнал.`,
  schedule: {
    kind: 'interval',
    intervalMs: REPORT_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  calls: [RecordAppWeekUcDef],
  emits: [],
});
