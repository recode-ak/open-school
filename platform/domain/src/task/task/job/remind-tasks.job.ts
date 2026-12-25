import { JobDef } from 'dmg-core';
import { TaskArDef } from '../task.ar';
import { TaskEvents } from '../task.events';
import { REMIND_AT } from '../task.types';

/**
 * Утренняя сводка: раз в сутки в 04:00 UTC (09:00 по школе в UTC+5;
 * расписание — в UTC, D-90; час — `REMIND_AT`) закрывает открытые задачи с
 * наступившим сроком исходом «истекло» (событие `expired` на задачу — о
 * закрытии сообщает владелец) и каждому исполнителю, кому
 * пора, отмечает напоминание задачам сводки — событие `remindersDue` на
 * исполнителя и `reminded` на задачу. Решают `TaskAr` и `TaskReminders`;
 * Job только проводит.
 */
export const RemindTasksJobDef = JobDef.define({
  name: 'remindTasks',
  label: 'Утренняя сводка задач',
  description:
    'Раз в сутки в 09:00 по школе закрывает задачи с вышедшим сроком исходом «истекло» (о закрытии сообщает владелец задачи) и каждому исполнителю, кому пора, собирает одну сводку открытых задач: без срока — через 3 дня от задачи, дальше раз в неделю, не чаще раза в 3 дня на человека; со сроком — за 2 дня до конца. Виды со своей цепочкой касаний в сводку не входят.',
  schedule: { kind: 'dailyAt', ...REMIND_AT },
  scans: [TaskArDef],
  emits: [TaskEvents.remindersDue, TaskEvents.reminded, TaskEvents.expired],
});
