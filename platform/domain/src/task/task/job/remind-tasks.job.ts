import { JobDef } from 'dmg-core';
import { TaskArDef } from '../task.ar';
import { TaskEvents } from '../task.events';
import { REMIND_AT } from '../task.types';

/**
 * Утренняя сводка: раз в сутки в 04:00 UTC (09:00 по школе в UTC+5;
 * расписание — в UTC, D-90; час — `REMIND_AT`) закрывает открытые дела с
 * наступившим сроком исходом «истекло» (событие `expired` на дело — о
 * закрытии сообщает владелец) и каждому исполнителю, кому
 * пора, отмечает напоминание делам сводки — событие `remindersDue` на
 * исполнителя и `reminded` на дело. Решают `TaskAr` и `TaskReminders`;
 * Job только проводит.
 */
export const RemindTasksJobDef = JobDef.define({
  name: 'remindTasks',
  label: 'Утренняя сводка дел',
  description:
    'Раз в сутки в 09:00 по школе закрывает дела с вышедшим сроком исходом «истекло» (о закрытии сообщает владелец дела) и каждому исполнителю, кому пора, собирает одну сводку открытых дел: без срока — через 3 дня от дела, дальше раз в неделю, не чаще раза в 3 дня на человека; со сроком — за 2 дня до конца. Виды со своей цепочкой касаний в сводку не входят.',
  schedule: { kind: 'dailyAt', ...REMIND_AT },
  scans: [TaskArDef],
  emits: [TaskEvents.remindersDue, TaskEvents.reminded, TaskEvents.expired],
});
