import { JobDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';

/**
 * Ежедневный обход простоя, 19:00 UTC (00:00 Казахстана; расписание Job — в
 * UTC, D-90). Кому сообщить, решает `StudentAr.noticeInactivity` (5-й день —
 * студенту, 7-й — ментору, по разу на простой, ментору снова в срок
 * «Оставить»; простой — только у записи «учится» в идущем потоке, без
 * ждущих итога); Job отбирает записи, спрашивает «поток идёт» у потока и
 * «ждёт итога» у `StudentProgressDqs` по снимку.
 */
export const InactivitySweepJobDef = JobDef.define({
  name: 'inactivitySweep',
  label: 'Мониторинг бездействующих студентов',
  description:
    'Раз в сутки отмечает простой и публикует события — студенту с 5-го дня, ментору с 7-го, один раз на простой (ментору снова, когда вышел срок «Оставить»); только записи, которые учатся в идущем потоке, без ждущих итога.',
  schedule: { kind: 'dailyAt', hour: 19, minute: 0 },
  scans: [StudentArDef],
  emits: [StudentEvents.inactivityWarning, StudentEvents.inactivityReported],
});
