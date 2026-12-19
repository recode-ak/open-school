import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import { type Identified, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { GetWindowMissUc } from './get-window-miss.uc';

// Данные сообщения о закрытом окне (SC-6, шаг 3): автор окна читает свою
// роль, поток и субъект окна, момент закрытия и написанное из положенного
// (`ReviewCampaignAr.missOf`); не автор — отказ Policy.

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;

const closed = campaign({
  createdAt: TEST_NOW - 7 * DAY - 5 * 60 * 60 * 1000,
  participants: [IDS.bob, IDS.carol],
});

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  campaigns.seed(closed);
});

const read = async (userId: string, campaignId = closed.uuid) => {
  const { app } = testAppContext({ at: TEST_NOW });
  return new GetWindowMissUc(
    { app, facades: new ModuleFacades(), campaigns, reviews },
    PeerReviewModuleDef,
  ).handle(
    { campaignId },
    new UserCaller<Identified>({ uuid: userId }),
    TEST_TRACE,
  );
};

describe('GetWindowMissUc', () => {
  it('субъект написал 1 из 3 — роль, поток, субъект, закрытие и счёт', async () => {
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.alice, recipientId: IDS.bob }],
        closed.uuid,
      ),
    );

    expect(expectOk(await read(IDS.alice))).toEqual({
      role: 'subject',
      streamId: IDS.scope,
      subjectId: IDS.alice,
      closedAt: closed.expiresAt,
      written: 1,
      total: 3,
    });
  });

  it('ментор — 0 из 1', async () => {
    expect(expectOk(await read(IDS.mentor))).toMatchObject({
      role: 'mentor',
      written: 0,
      total: 1,
    });
  });

  it('не автор окна — отказ Policy', async () => {
    expectErr(await read(IDS.bob), 'ACCESS_DENIED');
  });

  it('окна нет — NOT_FOUND', async () => {
    expectErr(
      await read(IDS.mentor, crypto.randomUUID()),
      'REVIEW_CAMPAIGN_NOT_FOUND',
    );
  });
});
