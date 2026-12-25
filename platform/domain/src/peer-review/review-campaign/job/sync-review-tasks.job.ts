import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { DAY_MS } from '../constants';
import { ReviewCampaignArDef } from '../review-campaign.ar';

/**
 * Сверка «Моих задач» по окнам отзывов: при старте и раз в сутки приводит
 * задачи живых окон к фактам (`syncTasks`, тихо): ментору — пока он не
 * написал отзыв, субъекту — пока не написал всем адресатам; срок задачи —
 * конец окна. Задачи истёкших окон закрывает «истекло» задание сводки модуля
 * задач. Конверты — `ReviewCampaignTasks`; Job только проводит.
 */
export const SyncReviewTasksJobDef = JobDef.define({
  name: 'syncReviewTasks',
  label: 'Сверить задачи по окнам отзывов',
  description:
    'При старте и раз в сутки приводит задачи живых окон отзывов к написанному: заводит недостающие со сроком — концом окна, закрывает неактуальные без события. Задачи истёкших окон закрывает по сроку утренняя сводка задач.',
  schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true },
  scans: [ReviewCampaignArDef],
  calls: [SyncTasksUcDef],
  emits: [],
});
