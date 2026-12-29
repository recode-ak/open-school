import {
  type ReviewCampaignAr,
  ReviewCampaignTasks,
} from '@o-scl/domain/peer-review';
import type { AppTask } from '@o-scl/domain/projects/contract';
import type { Timestamp } from 'dmg-core';
import type { PeerReviewDeps } from '../peer-review.module';

/**
 * Кого ждёт окно сейчас: правило — `ReviewCampaignTasks`, здесь — отзывы обоих
 * авторов из хранилища и полис потока.
 */
export class WindowTasks {
  constructor(
    private readonly deps: Pick<PeerReviewDeps, 'reviews' | 'polisOf'>,
  ) {}

  async waiting(campaign: ReviewCampaignAr, at: Timestamp): Promise<AppTask[]> {
    const { uuid, scopeId, mentorId, subjectId } = campaign;
    const { reviews, polisOf } = this.deps;
    const written = await Promise.all(
      [mentorId, subjectId].map((authorId) =>
        reviews.findByCampaignAndAuthor(uuid, authorId),
      ),
    );
    const rule = new ReviewCampaignTasks(campaign, polisOf(scopeId));
    return rule.waiting(written.flat(), at);
  }
}
