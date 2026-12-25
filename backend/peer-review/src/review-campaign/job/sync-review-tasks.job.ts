import {
  CampaignFactsDqs,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
  ReviewCampaignTasks,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

/** Вход `syncTasks` одного вида: задачи живых окон, которые ещё ждут. */
type Sync = InputOf<typeof SyncTasksUcDef>;

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

/**
 * Сверка задач окон отзывов, шаг — `syncTasks` вида (`job.forEach`: отказ
 * одного не останавливает другой): живые окна (`findExpiringAfter`) —
 * «Отзыв о подопечном», пока ментор не написал, «Отзывы после потока», пока
 * субъект не написал всем (`CampaignFactsDqs.myFacts`); момент — открытие
 * окна, срок — его конец. Задачи истёкших окон закрывает «истекло» задание
 * сводки модуля задач по сроку задачи, сверка их не трогает (п2 Ф1); задачу без
 * срока (заведённую до него) у истёкшего окна сверка закроет как лишнюю
 * (`cancelled`). Пустой список тоже сверяется.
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
    const live = (await this.resolve.campaigns.findExpiringAfter(at)).filter(
      (campaign) => !campaign.isExpired(at),
    );
    const steps: Sync[] = [
      { kind: mentorReview, items: await this.mentorItems(live, at) },
      { kind: subjectReviews, items: await this.subjectItems(live, at) },
    ];
    return job.forEach(steps, (step) => this.step(step, job.trace));
  }

  private async step(step: Sync, trace: Trace) {
    const res = await this.call(SyncTasksUcDef, step, this.caller, trace);
    if (!res.ok) return res;
    const { opened, closed } = res.value;
    if (opened + closed > 0) {
      this.resolve.app.logger.info(
        this.def.name,
        `Сверка задач: открыто ${opened}, закрыто ${closed}`,
        { kind: step.kind },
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

  /** Конверт задачи окна с моментом — открытие окна, со сроком — конец окна. */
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
        expiresAt: campaign.view().expiresAt,
      }),
      since: campaign.view().createdAt,
    };
  }
}
