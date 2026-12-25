import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../../student-group.const';
import { StudentArDef } from '../student.ar';

/**
 * Сверка «Моих задач» по записям студентов: при старте и раз в сутки
 * приводит задачи к тому, что ждёт в записях, — заявки в идущий поток и
 * просьбы ушедших вернуться ментору, задачи простоя студенту и ментору (по отметкам обхода, правило —
 * `StudentAr`) и задача итога ментору (запись ждёт итога, момент —
 * `StudentAr.programDoneAt`). Ждущее собирает репозиторий, сверяет модуль задач
 * (`syncTasks`, тихо); Job только проводит.
 */
export const SyncStudentTasksJobDef = JobDef.define({
  name: 'syncStudentTasks',
  label: 'Сверить задачи по записям студентов',
  description:
    'При старте и раз в сутки приводит «Мои задачи» к тому, что ждёт в записях студентов: заявки в поток, просьбы вернуться, задачи простоя и итога — заводит недостающие, закрывает неактуальные без события.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [StudentArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
