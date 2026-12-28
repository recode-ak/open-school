import { JobDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';
import { INACTIVITY_SWEEP_AT } from '../student.types';
import { STUDENT_POLIS_CALLS } from '../student-polis.const';

/**
 * Ежедневный обход простоя, 04:00 UTC (09:00 по школе в UTC+5; расписание Job
 * — в UTC, D-90; час — `INACTIVITY_SWEEP_AT`, его же берёт прогноз дат цепочки).
 * Что делать с записью, решает `StudentAr`: конец истёкшей паузы, отметки
 * 3/7 и шаги цепочки срока без занятий — `noticeInactivity`, запись «перестал
 * учиться» — `recordLapse` (только когда `lapseDue`); простой — только у
 * записи «учится» в идущем потоке, без ждущих итога, время без занятий — без
 * дней пауз. Job отбирает записи и даёт факты по их потокам и день школы.
 */
export const InactivitySweepJobDef = JobDef.define({
  name: 'inactivitySweep',
  label: 'Мониторинг бездействующих студентов',
  description:
    'Раз в сутки в 09:00 по школе закрывает истёкшие паузы (не вернулся — «пауза закончилась», задача студенту), отмечает простой и публикует события — студенту с 3-го дня, ментору с 7-го (после паузы — через 2 дня после её конца), один раз на простой (ментору снова, когда вышел срок «Напомнить позже»); по сроку потока — предупреждение студенту, через 2 дня ментору, ещё через 2 — запись «перестал учиться»; дни — без дней пауз; только записи, которые учатся в идущем потоке, без ждущих итога.',
  schedule: { kind: 'dailyAt', ...INACTIVITY_SWEEP_AT },
  scans: [StudentArDef],
  calls: [...STUDENT_POLIS_CALLS],
  emits: [
    StudentEvents.pauseEnded,
    StudentEvents.inactivityWarning,
    StudentEvents.inactivityReported,
    StudentEvents.lapseWarning,
    StudentEvents.lapseReported,
    StudentEvents.abandoned,
  ],
});
