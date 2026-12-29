import { beforeEach, describe, expect, it, mock } from 'bun:test';
import {
  PeerReviewModuleDef,
  ReviewAr,
  type ReviewRole,
  type ReviewState,
} from '@o-scl/domain/peer-review';
import { type Identified, UserCaller } from 'dmg-core';
import { expectOk, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { IDS, review } from '../review.fixture';
import type { ReviewRepo } from '../review.repo';
import { ReviewRepoFake } from '../review.repo.fake';
import { ListReviewsAboutUc } from './list-reviews-about.uc';

// Проводка: адресат берётся из входа, ответ — снимки DQS.

const as = (uuid: string) => new UserCaller<Identified>({ uuid });

let reviews: ReviewRepoFake;
beforeEach(() => {
  reviews = new ReviewRepoFake();
});

function makeUc() {
  const { app } = testAppContext();
  return new ListReviewsAboutUc(
    reviewDeps({ app, reviews }),
    PeerReviewModuleDef,
  );
}

/** Фейк отвечает `rows`; вызывает UC от имени ментора для `userId`. */
const about = (
  userId: string,
  rows: ReviewState[],
  filter: { scopeId?: string; role?: ReviewRole } = {},
) => {
  const findByRecipient = mock<ReviewRepo['findByRecipient']>(async () =>
    rows.map((r) => ReviewAr.restore(r)),
  );
  reviews.findByRecipient = findByRecipient;
  return {
    findByRecipient,
    run: () =>
      makeUc().handle({ userId, ...filter }, as(IDS.mentor), TEST_TRACE),
  };
};

describe('ListReviewsAboutUc', () => {
  it('читает отзывы адресата из входа, а не вызывающего; отдаёт снимки', async () => {
    const row = review({ recipientId: IDS.bob, authorId: IDS.alice });
    const { findByRecipient, run } = about(IDS.bob, [row]);

    const res = expectOk(await run());

    expect(findByRecipient).toHaveBeenCalledTimes(1);
    expect(findByRecipient.mock.calls[0]?.[0]).toBe(IDS.bob);
    expect(res.reviews).toHaveLength(1);
    expect(res.reviews[0]).toMatchObject({
      reviewId: row.uuid,
      authorId: IDS.alice,
      text: row.text,
    });
  });

  it('фильтры входа (scopeId, role) доходят до выборки', async () => {
    const forMe = review({
      recipientId: IDS.bob,
      scopeId: IDS.scope,
      direction: 'student_student',
    });
    const otherScope = review({
      recipientId: IDS.bob,
      scopeId: IDS.scope2,
      direction: 'student_student',
    });
    const asMentor = review({
      recipientId: IDS.bob,
      scopeId: IDS.scope,
      direction: 'student_mentor',
    });
    const { run } = about(IDS.bob, [forMe, otherScope, asMentor], {
      scopeId: IDS.scope,
      role: 'student',
    });

    const res = expectOk(await run());

    expect(res.reviews.map((r) => r.reviewId)).toEqual([forMe.uuid]);
  });
});
