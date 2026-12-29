import { JobDef } from 'dmg-core';
import { MINUTE_MS } from '../../student/student.types';
import { StudyDayArDef } from '../study-day.ar';
import { SUMMARY_INTERVAL_MINUTES } from '../study-day.const';
import { StudyDayEvents } from '../study-day.events';

/**
 * Вечерние сводки: с 22:00 до полуночи по школе берёт идущие потоки, о дне
 * которых ещё не говорили. Не `dailyAt`: сорванный прогон в тот же день не
 * повторился бы, а пропущенный за простой догнали бы и ночью. Прогон вне
 * вечера ничего не читает.
 */
export const SendDaySummariesJobDef = JobDef.define({
  name: 'sendDaySummaries',
  label: 'Прислать итоги дня',
  description:
    'С 22:00 до полуночи по школе раз в 10 минут: студенту, который занимался, — что он сделал за день, ментору каждого идущего потока — кто занимался, кто нет и где каждый в программе. Одна сводка на поток в день; polis молчит или ещё не записал сегодняшний конец урока — повтор следующим прогоном, после полуночи не шлёт.',
  // Сетка от начала часа: в целочасовой зоне первый прогон — ровно в 22:00
  schedule: {
    kind: 'interval',
    intervalMs: SUMMARY_INTERVAL_MINUTES * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  emits: [StudyDayEvents.studentSummaryDue, StudyDayEvents.streamSummaryDue],
});
