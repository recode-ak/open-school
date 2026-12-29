import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { GroupParticipantArDef } from '../group-participant.ar';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сверка дел организаторов с polis: заявки и участники без основания по правилу
 * `GroupParticipantTasks`. Громкая: дело, о котором polis не узнал вовремя,
 * — новое и для организатора.
 */
export const SyncOrganizerTasksJobDef = JobDef.define({
  name: 'syncOrganizerTasks',
  label: 'Сверить задачи организаторов',
  description:
    'Раз в час приводит задачи организаторов в polis к тому, что ждёт решения в группе студентов: заводит недостающие по ждущим заявкам и участникам без основания, закрывает лишние, снимает задачи с ушедших организаторов.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [GroupParticipantArDef],
  calls: [ListAppTasksUcDef, CloseAppTaskUcDef, SyncAppTasksUcDef],
  emits: [],
});
