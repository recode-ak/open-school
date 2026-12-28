import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import type { ReviewRepo } from './review/review.repo';
import { CreateReviewUc } from './review/uc/create-review.uc';
import { GetMyReviewUc } from './review/uc/get-my-review.uc';
import { ListReviewsAboutUc } from './review/uc/list-reviews-about.uc';
import { ListScopeFactsUc } from './review/uc/list-scope-facts.uc';
import { ListScopeReviewsUc } from './review/uc/list-scope-reviews.uc';
import { CloseLeftCampaignEr } from './review-campaign/er/close-left-campaign.er';
import { CloseReviewTasksEr } from './review-campaign/er/close-review-tasks.er';
import { CreateStudentCampaignEr } from './review-campaign/er/create-student-campaign.er';
import { OpenReviewTasksEr } from './review-campaign/er/open-review-tasks.er';
import { OpenMissedWindowsJob } from './review-campaign/job/open-missed-windows.job';
import { SyncReviewTasksJob } from './review-campaign/job/sync-review-tasks.job';
import type { ReviewCampaignRepo } from './review-campaign/review-campaign.repo';
import { GetCampaignRecipientsUc } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUc } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUc } from './review-campaign/uc/get-review-occasions.uc';
import { GetWindowMissUc } from './review-campaign/uc/get-window-miss.uc';
import { ListWindowMissersUc } from './review-campaign/uc/list-window-missers.uc';
// gen:defs:imports

/**
 * Резолвер модуля: платформа, фасады зависимостей (`facades` — состав потока
 * и законченная учёба из `stream`, открытие, закрытие и сверка задач из `task`; вызываемые UC — в
 * `calls` операций, D-43), репозитории кампаний и отзывов.
 */
export type PeerReviewDeps = ModuleDeps & {
  readonly campaigns: ReviewCampaignRepo;
  readonly reviews: ReviewRepo;
  // gen:deps
};

/** Карта «Def → класс» модуля peer-review (API-05). */
export const peerReviewMap = {
  useCases: {
    getMyCampaigns: GetMyCampaignsUc,
    getCampaignRecipients: GetCampaignRecipientsUc,
    getWindowMiss: GetWindowMissUc,
    listWindowMissers: ListWindowMissersUc,
    createReview: CreateReviewUc,
    getMyReview: GetMyReviewUc,
    listScopeReviews: ListScopeReviewsUc,
    listScopeFacts: ListScopeFactsUc,
    getReviewOccasions: GetReviewOccasionsUc,
    listReviewsAbout: ListReviewsAboutUc,
    // gen:defs:useCases
  },
  reactions: {
    createStudentCampaign: CreateStudentCampaignEr,
    closeLeftCampaign: CloseLeftCampaignEr,
    openReviewTasks: OpenReviewTasksEr,
    closeReviewTasks: CloseReviewTasksEr,
    // gen:defs:reactions
  },
  jobs: {
    openMissedWindows: OpenMissedWindowsJob,
    syncReviewTasks: SyncReviewTasksJob,
    // gen:defs:jobs
  },
} satisfies ModuleMap<typeof PeerReviewModuleDef, PeerReviewDeps, Identified>;

/** Модуль peer-review с зависимостями — для сборки приложения. */
export function createPeerReviewModule(deps: PeerReviewDeps) {
  return new ModuleFromDef<
    typeof PeerReviewModuleDef,
    PeerReviewDeps,
    Identified
  >(PeerReviewModuleDef, peerReviewMap, deps);
}
