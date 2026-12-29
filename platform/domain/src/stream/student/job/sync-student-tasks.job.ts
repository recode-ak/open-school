import { JobDef } from 'dmg-core';
import { APP_TASK_SYNC_CALLS } from '../../app-task-calls.const';
import { StudentArDef } from '../student.ar';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сверка дел по записям студентов с polis по правилу `StudentTasks`: заявки и
 * просьбы вернуться, простой, итог. Громкая: дело, о котором polis не узнал
 * вовремя, — новое и для человека.
 */
export const SyncStudentTasksJobDef = JobDef.define({
  name: 'syncStudentTasks',
  label: 'Сверить задачи по записям студентов',
  description:
    'Раз в час приводит задачи в polis к тому, что ждёт в записях студентов: заявки в поток, просьбы вернуться, простой и итог — заводит недостающие, закрывает лишние. Дела записи и потока с начатым действием оставляет как есть: чем оно кончится, ещё не видно; ждут дольше часа — называет журнал.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [StudentArDef],
  calls: [...APP_TASK_SYNC_CALLS],
  emits: [],
});
