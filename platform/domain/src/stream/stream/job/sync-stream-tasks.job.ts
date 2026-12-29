import { ListTasksUcDef } from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { APP_TASK_SYNC_CALLS } from '../../app-task-calls.const';
import { StreamArDef } from '../stream.ar';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сверка дел по самим потокам с polis по правилу `StreamTasks`. Громкая: она и
 * открывает «Запустить поток» — прогоны идут по целым часам UTC, один из них в
 * 9:00 школы.
 */
export const SyncStreamTasksJobDef = JobDef.define({
  name: 'syncStreamTasks',
  label: 'Сверить задачи по потокам',
  description:
    'Раз в час приводит задачи менторов в polis к тому, что ждёт в потоках: «Запустить поток» — у набора, чей день старта наступил, «Завершить поток» — у идущего, где исход есть у каждого, прошёл час и в полисе не осталось открытых задач. Заводит недостающие, закрывает лишние. Дела записи и потока с начатым действием оставляет как есть: чем оно кончится, ещё не видно; ждут дольше часа — называет журнал.',
  schedule: {
    kind: 'interval',
    intervalMs: HOUR_MS,
    alignUtc: true,
    runAtStart: true,
  },
  scans: [StreamArDef],
  calls: [...APP_TASK_SYNC_CALLS, ListTasksUcDef],
  emits: [],
});
