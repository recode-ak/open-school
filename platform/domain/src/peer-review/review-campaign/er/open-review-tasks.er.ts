import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { ReviewCampaignEvents } from '../review-campaign.events';

/**
 * Окно отзывов открыто — две задачи в «Моих задачах» (громко: «Новая задача»):
 * ментору «Отзыв о подопечном», субъекту «Отзывы после потока». Конверты —
 * `ReviewCampaignTasks`; окна без задач (выпуск, сбой реакции) заводит сверка
 * тихо.
 */
export const OpenReviewTasksErDef = EventReactionDef.define({
  name: 'openReviewTasks',
  label: 'Открыть задачи окна отзывов',
  description:
    'Когда открылось окно отзывов о судьбе студента потока, ментору открывается задача написать отзыв о подопечном, а самому студенту — написать отзывы ментору и соученикам.',
  on: [ReviewCampaignEvents.created],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
