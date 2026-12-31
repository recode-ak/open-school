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
import { ReviewCampaignArDef } from './review-campaign/review-campaign.ar';
import { GetCampaignRecipientsUcDef } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUcDef } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUcDef } from './review-campaign/uc/get-review-occasions.uc';
import { GetWindowMissUcDef } from './review-campaign/uc/get-window-miss.uc';
import { ListWindowMissersUcDef } from './review-campaign/uc/list-window-missers.uc';
import { CloseLeftRoundErDef } from './round-mark/er/close-left-round.er';
import { OpenReviewRoundErDef } from './round-mark/er/open-review-round.er';
import { TellRoundErDef } from './round-mark/er/tell-round.er';
import { CloseReturnedRoundsJobDef } from './round-mark/job/close-returned-rounds.job';
import { OpenMissedRoundsJobDef } from './round-mark/job/open-missed-rounds.job';
import { RemindLastDayJobDef } from './round-mark/job/remind-last-day.job';
import { TellMissedRoundsJobDef } from './round-mark/job/tell-missed-rounds.job';
import { TellNightRoundsJobDef } from './round-mark/job/tell-night-rounds.job';
import { RoundMarkArDef } from './round-mark/round-mark.ar';
import { ListPersonReviewsUcDef } from './round-mark/uc/list-person-reviews.uc';
import { ListStreamReviewsUcDef } from './round-mark/uc/list-stream-reviews.uc';
import { ReviseReviewUcDef } from './round-mark/uc/revise-review.uc';
import { SayOwnReviewWordUcDef } from './round-mark/uc/say-own-review-word.uc';

/**
 * Модуль отзывов: студент закончил учёбу или ушёл — в polis открывается круг, где
 * студент и ментор говорят друг о друге. Слова, сроки и задачи людей лежат в polis;
 * свой агрегат здесь один — отметка о круге: что о нём уже сказано людям. 3 ER —
 * открыть круг, закрыть круг вернувшегося, сказать о закрытом; 5 Job — догнать
 * пропущенное открытие и закрытие, сказать о закрытом, весть о котором пропала,
 * сказать утром о закрытом ночью, напомнить в последний день; 2 чтения отзывов из
 * кругов — для агента. Сообщения людям — `NotificationDef` UI на `RoundMarkEvents`.
 *
 * Кампании и отзывы (агрегаты и UC) — мёртвый код прежней версии: операций никто не
 * зовёт, файлы никто не пишет; снимет их уборка D-DEBT-82.
 */
export const PeerReviewModuleDef = ModuleDef.define({
  name: 'peer-review',
  label: 'Взаимные проверки',
  description: 'Отзывы студента и ментора друг о друге после учёбы.',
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
    ReviseReviewUcDef,
    SayOwnReviewWordUcDef,
  ],
  reactions: [OpenReviewRoundErDef, CloseLeftRoundErDef, TellRoundErDef],
  jobs: [
    OpenMissedRoundsJobDef,
    TellMissedRoundsJobDef,
    TellNightRoundsJobDef,
    RemindLastDayJobDef,
    CloseReturnedRoundsJobDef,
  ],
});
