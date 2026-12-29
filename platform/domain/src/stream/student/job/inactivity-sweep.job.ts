import { JobDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';
import { STUDENT_POLIS_CALLS } from '../student-polis.const';

/**
 * Обход простоя. Прогон — каждый час, а решает он на миг сегодняшних 9:00
 * (`IdleSweepTime`): удачный оставил отметки, и следующие молчат; polis молчал
 * в девять — человека предупредят в тот же день. Дела людей — `StudentTasks`.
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
    'С 9:00 до 21:00 по школе раз в час на миг 9:00 закрывает истёкшие паузы (не вернулся — «пауза закончилась», задача студенту), отмечает простой и публикует события — студенту с 3-го дня, ментору с 7-го (после паузы — через 2 дня после её конца), один раз на простой (ментору снова, когда вышел срок «Напомнить позже»); по сроку потока — предупреждение студенту, через 2 дня ментору, ещё через 2 — запись «перестал учиться»; дни — без дней пауз; только записи, которые учатся в идущем потоке, без ждущих итога.',
  schedule: { kind: 'interval', intervalMs: 60 * 60 * 1000, alignUtc: true },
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
