import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import { type Identified, UserCaller } from 'dmg-core';
import { expectOk, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { IDS, review } from '../review.fixture';
import { ReviewRepoFake } from '../review.repo.fake';
import { ListScopeFactsUc } from './list-scope-facts.uc';

const caller = new UserCaller<Identified>({ uuid: IDS.alice });

let reviews: ReviewRepoFake;
beforeEach(() => {
  reviews = new ReviewRepoFake();
});

function ask(scopeId = IDS.scope) {
  const { app } = testAppContext();
  return new ListScopeFactsUc(
    reviewDeps({ app, reviews }),
    PeerReviewModuleDef,
  ).handle({ scopeId }, caller, TEST_TRACE);
}

describe('ListScopeFactsUc', () => {
  it('отзывов нет — hasReviews false, count 0', async () => {
    expect(expectOk(await ask())).toEqual({
      hasReviews: false,
      reviewsCount: 0,
    });
  });

  it('отзывы есть — hasReviews true, count N', async () => {
    reviews.seed(review(), review());
    expect(expectOk(await ask())).toEqual({
      hasReviews: true,
      reviewsCount: 2,
    });
  });
});
