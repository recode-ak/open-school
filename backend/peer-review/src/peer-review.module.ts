import {
  type ExpiryHours,
  type FateKey,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import type { Identified, Timestamp } from 'dmg-core';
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
import { CloseReturnedRoundsJob } from './round-mark/job/close-returned-rounds.job';
import { RemindLastDayJob } from './round-mark/job/remind-last-day.job';
import { TellMissedRoundsJob } from './round-mark/job/tell-missed-rounds.job';
import { TellNightRoundsJob } from './round-mark/job/tell-night-rounds.job';
import type { RoundMarkRepo } from './round-mark/round-mark.repo';
import { ListPersonReviewsUc } from './round-mark/uc/list-person-reviews.uc';
import { ListStreamReviewsUc } from './round-mark/uc/list-stream-reviews.uc';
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
  /** Дневные часы школы: ночью людям об отзывах не пишут. */
  readonly expiryHours: ExpiryHours;
  /**
   * Миг, когда прежние окна стали кругами polis; нет — ещё не переносили. Круг,
   * открытый раньше, школа не закрывает и ничего о нём не говорит (`OwnRounds`).
   */
  roundsMovedAt(): Timestamp | undefined;
  /** Передышка между кругами: подряд они заняли бы у polis файл целиком. */
  pause(): Promise<void>;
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
    listPersonReviews: ListPersonReviewsUc,
    listStreamReviews: ListStreamReviewsUc,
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
    tellMissedRounds: TellMissedRoundsJob,
    tellNightRounds: TellNightRoundsJob,
    remindLastDay: RemindLastDayJob,
    closeReturnedRounds: CloseReturnedRoundsJob,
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
