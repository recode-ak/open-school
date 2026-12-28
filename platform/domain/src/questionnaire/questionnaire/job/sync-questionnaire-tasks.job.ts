import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { QuestionnaireArDef } from '../questionnaire.ar';

/** Час: столько дело может разойтись с анкетой, если ответ polis потерялся. */
export const SYNC_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Сверка дел «Закончить анкету» с polis: все начатые обычные анкеты по правилу
 * `QuestionnaireCompleteTask`, одним тихим списком. Команды пишут туда сами;
 * сверка нужна, когда ответ polis потерялся.
 */
export const SyncQuestionnaireTasksJobDef = JobDef.define({
  name: 'syncQuestionnaireTasks',
  label: 'Сверить задачи «Завершить анкету»',
  description:
    'Раз в час приводит задачи «Завершить анкету» в polis к начатым анкетам: заводит недостающую, закрывает задачи анкет, которые уже завершены или прерваны. Людям об этом не сообщает.',
  schedule: {
    kind: 'interval',
    intervalMs: SYNC_INTERVAL_MS,
    runAtStart: true,
  },
  scans: [QuestionnaireArDef],
  calls: [ListAppTasksUcDef, CloseAppTaskUcDef, SyncAppTasksUcDef],
  emits: [],
});
