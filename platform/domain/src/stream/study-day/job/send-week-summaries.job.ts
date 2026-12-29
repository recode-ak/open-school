import { JobDef } from 'dmg-core';
import { MINUTE_MS } from '../../student/student.types';
import { StudyDayArDef } from '../study-day.ar';
import { StudyDayEvents } from '../study-day.events';
import { WEEK_SUMMARY_INTERVAL_MINUTES } from '../study-week.const';

/**
 * Недельные сводки: в понедельник с 9:00 до 21:00 по школе берёт идущие потоки,
 * о прошедшей неделе которых ещё не говорили. Не `weeklyAt`: сорванный прогон в
 * тот же день не повторился бы. В остальное время прогон ничего не читает.
 */
export const SendWeekSummariesJobDef = JobDef.define({
  name: 'sendWeekSummaries',
  label: 'Прислать итоги недели',
  description:
    'В понедельник с 9:00 до 21:00 по школе раз в час, за неделю с понедельника по воскресенье: студенту, который учился, — что он сделал, ментору каждого идущего потока — кто не учился, кто слабо и как остальные. Одна сводка на поток в неделю; polis молчит или ещё не записал конец урока той недели — повтор следующим прогоном, с 21:00 не шлёт.',
  // Сетка от начала часа: в целочасовой зоне первый прогон — ровно в 9:00
  schedule: {
    kind: 'interval',
    intervalMs: WEEK_SUMMARY_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  emits: [
    StudyDayEvents.studentWeekSummaryDue,
    StudyDayEvents.streamWeekSummaryDue,
  ],
});
