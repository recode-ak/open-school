import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../../student-group.const';
import { StudentArDef } from '../student.ar';

/**
 * Сверка «Моих задач» по записям студентов: при старте и раз в сутки
 * приводит дела менторов к тому, что ждёт решения в записях (сейчас —
 * заявки в идущий поток). Ждущее собирает репозиторий, сверяет модуль задач
 * (`syncTasks`, тихо); Job только проводит.
 */
export const SyncStudentTasksJobDef = JobDef.define({
  name: 'syncStudentTasks',
  label: 'Сверить задачи по записям студентов',
  description:
    'При старте и раз в сутки приводит «Мои задачи» менторов к тому, что ждёт решения в записях студентов: заводит дела по ждущим заявкам в идущий поток, закрывает решённые без события.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [StudentArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
