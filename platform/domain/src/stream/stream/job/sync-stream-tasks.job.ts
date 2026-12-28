import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../../student-group.const';
import { StreamArDef } from '../stream.ar';

/**
 * Сверка «На мне» по потокам: при старте и раз в сутки приводит задачи
 * ментора к тому, что ждёт в потоках, — «пора запустить» у потоков в наборе,
 * которым пора (`StreamAr.isStartDue`, с момента «пора»), и «можно
 * завершить» у идущих потоков, где никто больше не учится и заявок нет
 * (`StreamMembersDqs.completable`). Сверяет модуль задач (`syncTasks`,
 * тихо); Job только проводит.
 */
export const SyncStreamTasksJobDef = JobDef.define({
  name: 'syncStreamTasks',
  label: 'Сверить задачи по потокам',
  description:
    'При старте и раз в сутки приводит задачи «На мне» у менторов к тому, что ждёт в потоках: задача «пора запустить» у потоков в наборе, которым пора, и задача «можно завершить» у идущих потоков, где никто больше не учится и заявок без решения нет, — заводит недостающие, закрывает неактуальные без события.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [StreamArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
