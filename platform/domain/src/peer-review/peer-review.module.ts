import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
import { ReviewArDef } from './review/review.ar';
import { CreateReviewUcDef } from './review/uc/create-review.uc';
import { GetMyReviewUcDef } from './review/uc/get-my-review.uc';
import { ListReviewsAboutUcDef } from './review/uc/list-reviews-about.uc';
import { ListScopeFactsUcDef } from './review/uc/list-scope-facts.uc';
import { ListScopeReviewsUcDef } from './review/uc/list-scope-reviews.uc';
import { CloseLeftCampaignErDef } from './review-campaign/er/close-left-campaign.er';
import { CloseReviewTasksErDef } from './review-campaign/er/close-review-tasks.er';
import { CreateStudentCampaignErDef } from './review-campaign/er/create-student-campaign.er';
import { NoticeWindowMissedErDef } from './review-campaign/er/notice-window-missed.er';
import { OpenReviewTasksErDef } from './review-campaign/er/open-review-tasks.er';
import { SyncReviewTasksJobDef } from './review-campaign/job/sync-review-tasks.job';
import { ReviewCampaignArDef } from './review-campaign/review-campaign.ar';
import { GetCampaignRecipientsUcDef } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUcDef } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUcDef } from './review-campaign/uc/get-review-occasions.uc';

/**
 * Модуль взаимных проверок: кампании отзывов (агрегат, 3 UC, 5 ER — создание
 * окна по судьбе, закрытие окна «ушёл» при возврате, открытие и закрытие дел
 * окна в «Моих задачах», сообщение о закрытии окна без отзыва; Job сверки дел) и отзывы (агрегат, 5 UC). Дела
 * окна — модуль задач (D-OS-19): ментору «Отзыв о подопечном», субъекту
 * «Отзывы после потока». Уведомления адресату — `NotificationDef` UI на
 * `ReviewEvents.created` и `ReviewEvents.rewritten`, не ER модуля.
 */
export const PeerReviewModuleDef = ModuleDef.define({
  name: 'peer-review',
  label: 'Взаимные проверки',
  description: 'Кампании и рецензии взаимных проверок студентов.',
  dependsOn: [UserModuleDef, StreamModuleDef, TaskModuleDef],
  aggregates: [ReviewCampaignArDef, ReviewArDef],
  useCases: [
    GetMyCampaignsUcDef,
    GetCampaignRecipientsUcDef,
    GetReviewOccasionsUcDef,
    CreateReviewUcDef,
    GetMyReviewUcDef,
    ListReviewsAboutUcDef,
    ListScopeReviewsUcDef,
    ListScopeFactsUcDef,
  ],
  reactions: [
    CreateStudentCampaignErDef,
    CloseLeftCampaignErDef,
    OpenReviewTasksErDef,
    CloseReviewTasksErDef,
    NoticeWindowMissedErDef,
  ],
  jobs: [SyncReviewTasksJobDef],
});
