import { TASK_SYNCS } from '@o-scl/assembly';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review/contract';
import { SyncStudyLessonsJobDef } from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef } from '@o-scl/domain/task/contract';
import { WishModuleDef } from '@o-scl/domain/wish/contract';

/** Утренняя сводка дел: шлют её не в любой час. */
export const DIGEST = RemindTasksJobDef.name;

/**
 * Без чего прогон репетиции негоден: сверки с polis, сводка дел и все задания
 * модулей, которые этот выпуск переделал, — желаний и отзывов. Новое задание
 * такого модуля попадает сюда само.
 */
export const REQUIRED_JOBS: readonly string[] = [
  ...new Set(
    [
      ...TASK_SYNCS.map(([, job]) => job),
      SyncStudyLessonsJobDef,
      ...WishModuleDef.jobs,
      ...PeerReviewModuleDef.jobs,
      RemindTasksJobDef,
    ].map(({ name }) => name),
  ),
];

/** То же для `v0.43.1` (`--bot`): её заданий в этой версии нет. */
export const REQUIRED_BEFORE: readonly string[] = [
  ...['syncOrganizerTasks', 'syncStudentTasks', 'syncStreamTasks'],
  ...['syncStudyLessons', 'syncQuestionnaireTasks', 'syncReviewTasks'],
  ...['openMissedWindows', 'remindIdleQuestionnaires', 'remindTasks'],
];
