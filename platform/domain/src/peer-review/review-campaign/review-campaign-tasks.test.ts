import { describe, expect, it } from 'bun:test';
import { TaskKind } from '@o-scl/domain/task/contract';
import { expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewTaskRefs,
} from '../peer-review-tasks.const';
import type { ReviewFact } from './campaign-facts.dqs';
import { ReviewCampaignAr } from './review-campaign.ar';
import { ReviewCampaignTasks } from './review-campaign-tasks';

// Кого и до какого мига ждёт окно отзывов — правило для команд и сверки; виды проходят словарь видов задач (`peer-review.`, не `peerReview.`).

const POLIS = '99999999-9999-4999-8999-999999999999';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MATE = '55555555-5555-4555-8555-555555555555';
const T0 = Date.UTC(2026, 11, 14, 9);

const campaign = expectOk(
  ReviewCampaignAr.create(
    {
      uuid: '11111111-1111-4111-8111-111111111111',
      scopeId: '22222222-2222-4222-8222-222222222222',
      subjectId: SUBJECT,
      mentorId: MENTOR,
      subjectOutcome: 'completed_passed',
      participantIds: [MATE],
    },
    T0,
  ),
);
const wrote = (authorId: string, ...recipients: string[]) =>
  recipients.map((recipientId) => ({ authorId, recipientId }));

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
  const waiting = (reviews: ReviewFact[] = [], at = T0) =>
    new ReviewCampaignTasks(campaign, POLIS).waiting(reviews, at);
  const kinds = (...args: Parameters<typeof waiting>) =>
    waiting(...args).map(({ kind }) => kind);

  it('окно открыто — ждёт ментора и субъекта, с открытия до конца окна', () => {
    const common = {
      key: campaign.uuid,
      refs: {
        campaignId: campaign.uuid,
        streamId: campaign.scopeId,
        subjectId: SUBJECT,
      },
      polisId: POLIS,
      since: T0,
      expiresAt: campaign.expiresAt,
    };
    expect(waiting()).toEqual([
      {
        ...common,
        kind: 'peer-review.mentorReview',
        text: 'Написать отзыв о студенте',
        personIds: [MENTOR],
      },
      {
        ...common,
        kind: 'peer-review.subjectReviews',
        text: 'Написать отзывы после потока',
        personIds: [SUBJECT],
      },
    ]);
  });

  it('написал всем — не ждёт; субъект без одного отзыва — ждёт', () => {
    expect(kinds(wrote(MENTOR, SUBJECT))).toEqual([
      'peer-review.subjectReviews',
    ]);
    expect(kinds(wrote(SUBJECT, MATE))).toHaveLength(2);
    expect(kinds(wrote(SUBJECT, MATE, MENTOR))).toEqual([
      'peer-review.mentorReview',
    ]);
  });

  it('окно закрылось — не ждёт никого', () => {
    expect(kinds([], campaign.expiresAt - 1)).toHaveLength(2);
    expect(kinds([], campaign.expiresAt)).toEqual([]);
  });

  it('refs проходят схему своего вида', () => {
    const [mentor, subject] = waiting();
    expect(v.is(PeerReviewTaskRefs.mentorReview, mentor?.refs)).toBe(true);
    expect(v.is(PeerReviewTaskRefs.subjectReviews, subject?.refs)).toBe(true);
  });
});
