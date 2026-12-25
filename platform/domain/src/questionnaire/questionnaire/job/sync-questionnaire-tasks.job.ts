import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { QuestionnaireArDef } from '../questionnaire.ar';

/** Сверка — при старте и раз в сутки. */
export const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Сверка задач «Завершить анкету»: при старте и раз в сутки приводит их к
 * обычным анкетам в работе. Анкеты отбирает репозиторий, конверт задачи —
 * `QuestionnaireCompleteTask`, сверяет модуль задач (`syncTasks`); Job
 * только проводит.
 */
export const SyncQuestionnaireTasksJobDef = JobDef.define({
  name: 'syncQuestionnaireTasks',
  label: 'Сверить задачи «Завершить анкету»',
  description:
    'При старте и раз в сутки приводит задачи «Завершить анкету» к начатым анкетам: заводит задачу респонденту анкеты, начатой без задачи (в том числе до выпуска), закрывает задачи анкет, которые уже завершены или прерваны.',
  schedule: {
    kind: 'interval',
    intervalMs: SYNC_INTERVAL_MS,
    runAtStart: true,
  },
  scans: [QuestionnaireArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
