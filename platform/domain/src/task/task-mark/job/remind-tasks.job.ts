import { ListAppTasksUcDef } from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskMarkEvents } from '../task-mark.events';

/**
 * Утренняя сводка. Прогон — каждый час, а решает он на миг сегодняшних 9:00
 * (`ReminderTime`): удачный оставил отметки, и следующие молчат; polis молчал в
 * девять — сводка придёт в тот же день. Что напомнить — `TaskReminders`.
 */
export const RemindTasksJobDef = JobDef.define({
  name: 'remindTasks',
  label: 'Утренняя сводка задач',
  description:
    'С 9:00 до 21:00 по школе раз в час читает задачи школы в polis и каждому, кому пора, собирает одну сводку в день: без срока — через 3 дня ожидания, дальше раз в неделю, не чаще раза в 3 дня на человека; со сроком — за 2 дня до конца. Виды со своей цепочкой касаний в сводку не входят.',
  schedule: { kind: 'interval', intervalMs: 60 * 60 * 1000, alignUtc: true },
  scans: [TaskMarkArDef],
  calls: [ListAppTasksUcDef],
  emits: [TaskMarkEvents.remindersDue, TaskMarkEvents.reminded],
});
