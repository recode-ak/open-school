import { PolisModuleDef } from '@o-scl/domain/polis/contract';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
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
import { CreateStudentCampaignErDef } from './review-campaign/er/create-student-campaign.er';
import { OpenMissedWindowsJobDef } from './review-campaign/job/open-missed-windows.job';
import { SyncReviewTasksJobDef } from './review-campaign/job/sync-review-tasks.job';
import { ReviewCampaignArDef } from './review-campaign/review-campaign.ar';
import { GetCampaignRecipientsUcDef } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUcDef } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUcDef } from './review-campaign/uc/get-review-occasions.uc';
import { GetWindowMissUcDef } from './review-campaign/uc/get-window-miss.uc';
import { ListWindowMissersUcDef } from './review-campaign/uc/list-window-missers.uc';
import { TellRoundErDef } from './round-mark/er/tell-round.er';
import { CloseReturnedRoundsJobDef } from './round-mark/job/close-returned-rounds.job';
import { RemindLastDayJobDef } from './round-mark/job/remind-last-day.job';
import { TellMissedRoundsJobDef } from './round-mark/job/tell-missed-rounds.job';
import { TellNightRoundsJobDef } from './round-mark/job/tell-night-rounds.job';
import { RoundMarkArDef } from './round-mark/round-mark.ar';
import { ListPersonReviewsUcDef } from './round-mark/uc/list-person-reviews.uc';
import { ListStreamReviewsUcDef } from './round-mark/uc/list-stream-reviews.uc';

/**
 * Модуль взаимных проверок: кампании отзывов (агрегат, 5 UC, 2 ER — создание
 * окна по судьбе и закрытие окна «ушёл» при возврате; 2 Job — окна, пропущенные
 * реакцией, и сверка задач; чтения сообщения о закрытом окне — кому и что не
 * написано), отзывы (агрегат, 5 UC) и отметки о кругах (агрегат, 1 ER: круг
 * отзывов в polis закрылся — сказать тем, о ком написали; 4 Job: сказать о
 * закрытом, весть о котором пропала, сказать утром о закрытом ночью, напомнить в последний день, закрыть круг вернувшегося;
 * 2 чтения отзывов из кругов — для агента; кругов приложение пока не открывает). Дела окна лежат в polis (D-OS-19), их
 * пишут эти же операции: ментору «Отзыв о подопечном», субъекту «Отзывы после
 * потока». Уведомления адресату — `NotificationDef` UI на
 * `ReviewEvents.created` и `ReviewEvents.rewritten`, не ER модуля.
 */
export const PeerReviewModuleDef = ModuleDef.define({
  name: 'peer-review',
  label: 'Взаимные проверки',
  description: 'Кампании и рецензии взаимных проверок студентов.',
  dependsOn: [
    UserModuleDef,
    StreamModuleDef,
    ProjectsModuleDef,
    PolisModuleDef,
    TaskModuleDef,
    QuestionnairesModuleDef,
  ],
  aggregates: [ReviewCampaignArDef, ReviewArDef, RoundMarkArDef],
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
    ListPersonReviewsUcDef,
    ListStreamReviewsUcDef,
  ],
  reactions: [
    CreateStudentCampaignErDef,
    CloseLeftCampaignErDef,
    TellRoundErDef,
  ],
  jobs: [
    OpenMissedWindowsJobDef,
    SyncReviewTasksJobDef,
    TellMissedRoundsJobDef,
    TellNightRoundsJobDef,
    RemindLastDayJobDef,
    CloseReturnedRoundsJobDef,
  ],
});
