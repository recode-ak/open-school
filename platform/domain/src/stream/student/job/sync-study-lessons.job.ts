import {
  ListAppTasksUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { StreamArDef } from '../../stream/stream.ar';
import { StudentArDef } from '../student.ar';

const HOUR_MS = 3_600_000;

/**
 * Сверка открытых уроков с polis: живая запись ведёт их сама, а сверка
 * возвращает потерянное и закрывает лишнее. Раз в час, а не в сутки: упавший
 * прогон повторится следующим. Целей она не лечит.
 */
export const SyncStudyLessonsJobDef = JobDef.define({
  name: 'syncStudyLessons',
  label: 'Сверить уроки с polis',
  description:
    'Раз в час приводит открытые уроки студентов в polis к записям школы: недостающие открывает, лишние закрывает, людям не сообщает. Уроки студентов, на чьё действие polis не ответил, оставляет как есть: сначала его доделает разбор; ждут дольше часа — называет журнал. Строку, которую polis не взял, называет журнал.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [StudentArDef, StreamArDef],
  calls: [ListAppTasksUcDef, SyncAppTasksUcDef],
  emits: [],
});
