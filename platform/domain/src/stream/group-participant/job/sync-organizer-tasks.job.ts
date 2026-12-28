import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../../student-group.const';
import { GroupParticipantArDef } from '../group-participant.ar';

/**
 * Сверка «На мне» организаторов: при старте и раз в сутки приводит их к
 * тому, что ждёт решения в группе студентов. Ждущее собирает репозиторий и
 * `GroupOutsidersDqs`, сверяет модуль задач (`syncTasks`); Job только
 * проводит.
 */
export const SyncOrganizerTasksJobDef = JobDef.define({
  name: 'syncOrganizerTasks',
  label: 'Сверить задачи организаторов',
  description:
    'При старте и раз в сутки приводит задачи «На мне» у организаторов к тому, что ждёт решения в группе студентов: заводит задачи по ждущим заявкам и участникам без основания, закрывает решённые без события и задачи ушедших организаторов.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [GroupParticipantArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
