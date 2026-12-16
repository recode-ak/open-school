import { JobDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';
import { INACTIVITY_SWEEP_AT } from '../student.types';

/**
 * Ежедневный обход простоя, 19:00 UTC (00:00 Казахстана; расписание Job — в
 * UTC, D-90; час — `INACTIVITY_SWEEP_AT`, его же берёт прогноз дат цепочки).
 * Что делать с записью, решает `StudentAr`: отметки 5/7 и шаги цепочки срока
 * без занятий — `noticeInactivity`, запись «перестал учиться» — `recordLapse`
 * (только когда `lapseDue`); простой — только у записи «учится» в идущем
 * потоке, без ждущих итога. Job отбирает записи и даёт факты по их потокам.
 */
export const InactivitySweepJobDef = JobDef.define({
  name: 'inactivitySweep',
  label: 'Мониторинг бездействующих студентов',
  description:
    'Раз в сутки отмечает простой и публикует события — студенту с 5-го дня, ментору с 7-го, один раз на простой (ментору снова, когда вышел срок «Оставить»); по сроку потока — предупреждение студенту, через 2 дня ментору, ещё через 2 — запись «перестал учиться»; только записи, которые учатся в идущем потоке, без ждущих итога.',
  schedule: { kind: 'dailyAt', ...INACTIVITY_SWEEP_AT },
  scans: [StudentArDef],
  emits: [
    StudentEvents.inactivityWarning,
    StudentEvents.inactivityReported,
    StudentEvents.lapseWarning,
    StudentEvents.lapseReported,
    StudentEvents.abandoned,
  ],
});
