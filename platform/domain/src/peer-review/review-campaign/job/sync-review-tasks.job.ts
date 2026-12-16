import { CloseTasksUcDef, SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../constants';
import { ReviewCampaignArDef } from '../review-campaign.ar';

/**
 * Сверка «Моих задач» по окнам отзывов: при старте и раз в сутки закрывает
 * дела окон, истёкших за последние `EXPIRED_TASKS_LOOKBACK_DAYS` суток,
 * исходом «истекло» (`closeTasks`), затем приводит дела живых окон к фактам
 * (`syncTasks`, тихо): ментору — пока он не написал отзыв, субъекту — пока
 * не написал всем адресатам. Конверты — `ReviewCampaignTasks`; Job только
 * проводит.
 */
export const SyncReviewTasksJobDef = JobDef.define({
  name: 'syncReviewTasks',
  label: 'Сверить задачи по окнам отзывов',
  description:
    'При старте и раз в сутки закрывает задачи окон отзывов, которые закрылись по времени, исходом «истекло», а задачи живых окон приводит к написанному: заводит недостающие, закрывает неактуальные без события.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [ReviewCampaignArDef],
  calls: [SyncTasksUcDef, CloseTasksUcDef],
  emits: [],
});
