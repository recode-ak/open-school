import type { AppTask } from '@o-scl/domain/projects/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import { PEER_REVIEW_TASK_KINDS } from '../peer-review-tasks.const';
import { CampaignFactsDqs, type ReviewFact } from './campaign-facts.dqs';
import type { ReviewCampaignAr } from './review-campaign.ar';

/**
 * Правило «что ждёт» у окна отзывов — одно для команд и сверки: пока окно
 * открыто, ментор пишет о студенте, студент — ментору и соученикам; написал
 * всем — больше не ждёт. Ключ — окно: у вернувшегося окна «ушёл» и «завершил» —
 * разные дела. Лежат в полисе потока, текст видят все — имён в нём нет.
 *
 * @see ./review-campaign-tasks.test.ts
 */
export class ReviewCampaignTasks {
  constructor(
    private readonly campaign: ReadonlyAr<ReviewCampaignAr>,
    private readonly polisId: string,
  ) {}

  waiting(reviews: readonly ReviewFact[], at: Timestamp): AppTask[] {
    const { campaign } = this;
    if (campaign.isExpired(at)) return [];
    const facts = new CampaignFactsDqs(campaign, reviews);
    return this.authors()
      .filter(({ personId }) => {
        const progress = facts.myFacts(personId, at)?.progress;
        return progress !== undefined && progress.done < progress.total;
      })
      .map(({ kind, text, personId }) => ({
        kind,
        key: campaign.uuid,
        text,
        refs: {
          campaignId: campaign.uuid,
          streamId: campaign.scopeId,
          subjectId: campaign.subjectId,
        },
        personIds: [personId],
        polisId: this.polisId,
        since: campaign.view().createdAt,
        expiresAt: campaign.expiresAt,
      }));
  }

  private authors() {
    const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;
    const { mentorId, subjectId } = this.campaign;
    return [
      {
        kind: mentorReview,
        text: 'Написать отзыв о студенте',
        personId: mentorId,
      },
      {
        kind: subjectReviews,
        text: 'Написать отзывы после потока',
        personId: subjectId,
      },
    ];
  }
}
