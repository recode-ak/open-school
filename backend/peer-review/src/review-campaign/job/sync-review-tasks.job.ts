import {
  CampaignFactsDqs,
  DAY_MS,
  EXPIRED_TASKS_LOOKBACK_DAYS,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
  ReviewCampaignTasks,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import { CloseTasksUcDef, SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

/** Вход `syncTasks` одного вида: дела живых окон, которые ещё ждут. */
type Sync = InputOf<typeof SyncTasksUcDef>;
/** Вход `closeTasks`: дело истёкшего окна. */
type Close = InputOf<typeof CloseTasksUcDef>;
/** Шаг сверки — своя UoW и свой отказ (`job.forEach`). */
type Step = { readonly close: Close } | { readonly sync: Sync };

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

/**
 * Сверка дел окон отзывов, шаг — вызов модуля задач (`job.forEach`: отказ
 * одного не останавливает остальные):
 * 1. окна, закрывшиеся за последние `EXPIRED_TASKS_LOOKBACK_DAYS` суток
 *    (`findExpiringAfter`; в том числе закрытые возвратом), — `closeTasks`
 *    обоих видов исходом «истекло» (повтор закрытого ничего не меняет);
 * 2. живые окна — `syncTasks` по виду: «Отзыв о подопечном», пока ментор не
 *    написал, «Отзывы после потока», пока субъект не написал всем
 *    (`CampaignFactsDqs.myFacts`); момент — открытие окна. Окно, истёкшее
 *    раньше, сверка закроет как лишнее (`cancelled`) — допустимо (бриф Т3 Ф6
 *    § 13). Пустой список тоже сверяется.
 *
 * @see review-campaign/job/sync-review-tasks.job.test.ts
 */
export class SyncReviewTasksJob extends JobFromDef<
  typeof SyncReviewTasksJobDef,
  PeerReviewDeps
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(SyncReviewTasksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    const campaigns = await this.resolve.campaigns.findExpiringAfter(
      at - EXPIRED_TASKS_LOOKBACK_DAYS * DAY_MS,
    );
    const expired = campaigns.filter((campaign) => campaign.isExpired(at));
    const live = campaigns.filter((campaign) => !campaign.isExpired(at));
    const steps: Step[] = [
      ...expired.flatMap((campaign) =>
        [mentorReview, subjectReviews].map((kind) => ({
          close: { kind, key: campaign.uuid, outcome: 'expired' as const },
        })),
      ),
      { sync: { kind: mentorReview, items: await this.mentorItems(live, at) } },
      {
        sync: {
          kind: subjectReviews,
          items: await this.subjectItems(live, at),
        },
      },
    ];
    return job.forEach(steps, (step) => this.step(step, job.trace));
  }

  private async step(step: Step, trace: Trace) {
    if ('close' in step) {
      const res = await this.call(
        CloseTasksUcDef,
        step.close,
        this.caller,
        trace,
      );
      return res.ok ? ok() : res;
    }
    const res = await this.call(SyncTasksUcDef, step.sync, this.caller, trace);
    if (!res.ok) return res;
    const { opened, closed } = res.value;
    if (opened + closed > 0) {
      this.resolve.app.logger.info(
        this.def.name,
        `Сверка задач: открыто ${opened}, закрыто ${closed}`,
        { kind: step.sync.kind },
      );
    }
    return ok();
  }

  /** «Отзыв о подопечном» — живые окна, где ментор ещё не написал. */
  private async mentorItems(
    live: readonly ReviewCampaignAr[],
    at: number,
  ): Promise<Sync['items']> {
    const items: Sync['items'][number][] = [];
    for (const campaign of live) {
      if (await this.waits(campaign, campaign.mentorId, at)) {
        items.push(this.since(campaign, ReviewCampaignTasks.mentorReview));
      }
    }
    return items;
  }

  /** «Отзывы после потока» — живые окна, где субъект написал не всем. */
  private async subjectItems(
    live: readonly ReviewCampaignAr[],
    at: number,
  ): Promise<Sync['items']> {
    const items: Sync['items'][number][] = [];
    for (const campaign of live) {
      if (await this.waits(campaign, campaign.subjectId, at)) {
        items.push(this.since(campaign, ReviewCampaignTasks.subjectReviews));
      }
    }
    return items;
  }

  /** Автор окна написал не всем своим адресатам. */
  private async waits(
    campaign: ReviewCampaignAr,
    authorId: string,
    at: number,
  ): Promise<boolean> {
    const mine = await this.resolve.reviews.findByCampaignAndAuthor(
      campaign.uuid,
      authorId,
    );
    const facts = new CampaignFactsDqs(campaign, mine).myFacts(authorId, at);
    return facts !== undefined && facts.progress.done < facts.progress.total;
  }

  /** Конверт дела окна с моментом — открытие окна. */
  private since(
    campaign: ReviewCampaignAr,
    envelope: typeof ReviewCampaignTasks.mentorReview,
  ): Sync['items'][number] {
    return {
      ...envelope({
        campaignId: campaign.uuid,
        scopeId: campaign.scopeId,
        subjectId: campaign.subjectId,
        mentorId: campaign.mentorId,
      }),
      since: campaign.view().createdAt,
    };
  }
}
