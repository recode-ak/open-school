import { TaskEvents } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { ReviewCampaignArDef } from '../review-campaign.ar';
import { ReviewCampaignEvents } from '../review-campaign.events';

/**
 * Окно отзывов закрылось сроком: модуль задач закрыл дело окна «истекло»
 * (`task.task.expired`, виды `peer-review.mentorReview`,
 * `peer-review.subjectReviews`). Написал ли исполнитель всем адресатам —
 * решает `ReviewCampaignAr.noticeMissed`; не всем — событие `windowMissed`
 * (сообщение о закрытии ему одному, В4-A), всем — ничего.
 */
export const NoticeWindowMissedErDef = EventReactionDef.define({
  name: 'noticeWindowMissed',
  label: 'Сообщить, что окно отзывов закрылось без отзыва',
  description:
    'Когда окно отзывов закрылось сроком, а ментор не написал отзыв о подопечном или студент написал не всем адресатам, ему одному уходит сообщение о закрытии: окно закрылось, что не написано. Написавшему всё — ничего.',
  on: [TaskEvents.expired],
  touches: [ReviewCampaignArDef],
  emits: [ReviewCampaignEvents.windowMissed],
});
