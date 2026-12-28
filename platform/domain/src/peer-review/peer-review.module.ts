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
import { OpenReviewTasksErDef } from './review-campaign/er/open-review-tasks.er';
import { OpenMissedWindowsJobDef } from './review-campaign/job/open-missed-windows.job';
import { SyncReviewTasksJobDef } from './review-campaign/job/sync-review-tasks.job';
import { ReviewCampaignArDef } from './review-campaign/review-campaign.ar';
import { GetCampaignRecipientsUcDef } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUcDef } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUcDef } from './review-campaign/uc/get-review-occasions.uc';
import { GetWindowMissUcDef } from './review-campaign/uc/get-window-miss.uc';
import { ListWindowMissersUcDef } from './review-campaign/uc/list-window-missers.uc';

/**
 * Модуль взаимных проверок: кампании отзывов (агрегат, 5 UC, 4 ER — создание
 * окна по судьбе, закрытие окна «ушёл» при возврате, открытие и закрытие задач
 * окна в «Моих задачах»; 2 Job — окна, пропущенные реакцией, и сверка задач; чтения сообщения о закрытом окне —
 * кому и что не написано) и отзывы (агрегат, 5 UC). Задачи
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
    GetWindowMissUcDef,
    ListWindowMissersUcDef,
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
  ],
  jobs: [OpenMissedWindowsJobDef, SyncReviewTasksJobDef],
});
