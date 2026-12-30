import {
  type ExpiryHours,
  type FateKey,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import type { ReviewRepo } from './review/review.repo';
import { CreateReviewUc } from './review/uc/create-review.uc';
import { GetMyReviewUc } from './review/uc/get-my-review.uc';
import { ListReviewsAboutUc } from './review/uc/list-reviews-about.uc';
import { ListScopeFactsUc } from './review/uc/list-scope-facts.uc';
import { ListScopeReviewsUc } from './review/uc/list-scope-reviews.uc';
import { CloseLeftCampaignEr } from './review-campaign/er/close-left-campaign.er';
import { CreateStudentCampaignEr } from './review-campaign/er/create-student-campaign.er';
import { OpenMissedWindowsJob } from './review-campaign/job/open-missed-windows.job';
import { SyncReviewTasksJob } from './review-campaign/job/sync-review-tasks.job';
import type { ReviewCampaignRepo } from './review-campaign/review-campaign.repo';
import { GetCampaignRecipientsUc } from './review-campaign/uc/get-campaign-recipients.uc';
import { GetMyCampaignsUc } from './review-campaign/uc/get-my-campaigns.uc';
import { GetReviewOccasionsUc } from './review-campaign/uc/get-review-occasions.uc';
import { GetWindowMissUc } from './review-campaign/uc/get-window-miss.uc';
import { ListWindowMissersUc } from './review-campaign/uc/list-window-missers.uc';
import { TellRoundEr } from './round-mark/er/tell-round.er';
import type { RoundMarkRepo } from './round-mark/round-mark.repo';
// gen:defs:imports

/**
 * Резолвер модуля: платформа, фасады зависимостей (`facades` — состав потока
 * и законченная учёба из `stream`, дела школы из `projects`, круг из
 * `questionnaires`; вызываемые UC — в `calls` операций, D-43), репозитории
 * кампаний, отзывов и отметок о кругах.
 */
export type PeerReviewDeps = ModuleDeps & {
  readonly campaigns: ReviewCampaignRepo;
  readonly reviews: ReviewRepo;
  readonly roundMarks: RoundMarkRepo;
  /** Очередь `tasks`: от записи дела в polis до своей записи. */
  readonly taskTurns: TaskTurns;
  /** Полис потока: в нём лежат дела его окон. */
  polisOf(streamId: string): string;
  /** id окна — всегда тот же у ключа: повтор узнаёт в polis своё дело. */
  windowId(key: FateKey): string;
  /** Часы, в которые сверка закрывает истёкшие дела. */
  readonly expiryHours: ExpiryHours;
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
    tellRound: TellRoundEr,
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
