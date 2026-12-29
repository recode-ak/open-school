import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import { type Identified, UserCaller } from 'dmg-core';
import { expectOk, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { CAMPAIGN_ID, IDS, review, TEXT } from '../review.fixture';
import { ReviewRepoFake } from '../review.repo.fake';
import { GetMyReviewUc } from './get-my-review.uc';

// Автор — субъект вызова.

const as = (uuid: string) => new UserCaller<Identified>({ uuid });

let reviews: ReviewRepoFake;
beforeEach(() => {
  reviews = new ReviewRepoFake();
});

function makeUc() {
  const { app } = testAppContext();
  return new GetMyReviewUc(reviewDeps({ app, reviews }), PeerReviewModuleDef);
}

const ask = (
  userId: string,
  campaignId = CAMPAIGN_ID,
  recipientId = IDS.mentor,
) => makeUc().handle({ campaignId, recipientId }, as(userId), TEST_TRACE);

describe('GetMyReviewUc (S04 — текст моего отзыва)', () => {
  it('отзыв есть — found: true и текст', async () => {
    reviews.seed(review({ text: TEXT }));
    expect(expectOk(await ask(IDS.alice))).toEqual({ found: true, text: TEXT });
  });

  it('отзыва нет — found: false', async () => {
    expect(expectOk(await ask(IDS.alice))).toEqual({ found: false });
  });
});
