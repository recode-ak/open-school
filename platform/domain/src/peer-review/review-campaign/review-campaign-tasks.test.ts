import { describe, expect, it } from 'bun:test';
import { TaskKind } from '@o-scl/domain/task/contract';
import * as v from 'valibot';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewTaskRefs,
} from '../peer-review-tasks.const';
import { ReviewCampaignTasks } from './review-campaign-tasks';

// Т3 Ф6 Д-7: задачи отзывов окна — ключ окно, исполнитель ментор или субъект;
// виды проходят словарь видов задач (`peer-review.`, не `peerReview.`).

const opened = {
  campaignId: '11111111-1111-4111-8111-111111111111',
  scopeId: '22222222-2222-4222-8222-222222222222',
  subjectId: '33333333-3333-4333-8333-333333333333',
  mentorId: '44444444-4444-4444-8444-444444444444',
  expiresAt: Date.UTC(2026, 11, 21, 9),
};
const refs = {
  campaignId: opened.campaignId,
  streamId: opened.scopeId,
  subjectId: opened.subjectId,
};

describe('PEER_REVIEW_TASK_KINDS', () => {
  it.each(Object.values(PEER_REVIEW_TASK_KINDS))(
    '%s проходит TaskKind',
    (kind) => {
      expect(v.safeParse(TaskKind, kind).success).toBe(true);
    },
  );

  it('виды — peer-review.mentorReview и peer-review.subjectReviews', () => {
    expect(PEER_REVIEW_TASK_KINDS).toEqual({
      mentorReview: 'peer-review.mentorReview',
      subjectReviews: 'peer-review.subjectReviews',
    });
  });
});

describe('ReviewCampaignTasks', () => {
  it('mentorReview — ключ окно, refs окна, исполнитель ментор, срок — конец окна', () => {
    expect(ReviewCampaignTasks.mentorReview(opened)).toEqual({
      key: opened.campaignId,
      refs,
      executorIds: [opened.mentorId],
      expiresAt: opened.expiresAt,
    });
  });

  it('subjectReviews — ключ окно, refs окна, исполнитель субъект, срок — конец окна', () => {
    expect(ReviewCampaignTasks.subjectReviews(opened)).toEqual({
      key: opened.campaignId,
      refs,
      executorIds: [opened.subjectId],
      expiresAt: opened.expiresAt,
    });
  });

  it('refs проходят схему своего вида', () => {
    expect(
      v.safeParse(
        PeerReviewTaskRefs.mentorReview,
        ReviewCampaignTasks.mentorReview(opened).refs,
      ).success,
    ).toBe(true);
    expect(
      v.safeParse(
        PeerReviewTaskRefs.subjectReviews,
        ReviewCampaignTasks.subjectReviews(opened).refs,
      ).success,
    ).toBe(true);
  });
});
