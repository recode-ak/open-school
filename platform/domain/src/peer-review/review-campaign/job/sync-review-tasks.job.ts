import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { ReviewCampaignArDef } from '../review-campaign.ar';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сверка дел окон отзывов с polis: живые окна по правилу `ReviewCampaignTasks`,
 * дела истёкших окон — «срок вышел»: сам срок их не закрывает. Закрывает их
 * только с 9:00 до 21:00 по школе (`ExpiryHours`), остальное — круглые сутки.
 */
export const SyncReviewTasksJobDef = JobDef.define({
  name: 'syncReviewTasks',
  label: 'Сверить задачи по окнам отзывов',
  description:
    'Раз в час приводит задачи об отзывах в polis к открытым окнам: заводит недостающие, закрывает лишние — отменой, а задачи истёкших окон — по сроку и только с 9:00 до 21:00 по школе.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [ReviewCampaignArDef],
  calls: [ListAppTasksUcDef, CloseAppTaskUcDef, SyncAppTasksUcDef],
  emits: [],
});
