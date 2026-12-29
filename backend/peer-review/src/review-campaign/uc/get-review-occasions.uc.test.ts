import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import { type Identified, UserCaller } from 'dmg-core';
import { expectOk, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { campaign, IDS, T0 } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { GetReviewOccasionsUc } from './get-review-occasions.uc';

const reader = new UserCaller<Identified>({ uuid: IDS.stranger });

let campaigns: ReviewCampaignRepoFake;
let uc: GetReviewOccasionsUc;
beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  const { app } = testAppContext({ at: T0 });
  uc = new GetReviewOccasionsUc(
    reviewDeps({ app, campaigns }),
    PeerReviewModuleDef,
  );
});

describe('GetReviewOccasionsUc', () => {
  it('повод кампании: контекст, субъект, исход, ментор, момент итога; неизвестный id пропущен', async () => {
    const dropped = campaign({
      subjectId: IDS.carol,
      payload: { subjectOutcome: 'dropped', mentorId: IDS.mentor },
    });
    campaigns.seed(dropped);

    const out = expectOk(
      await uc.handle(
        { campaignIds: [dropped.uuid, crypto.randomUUID()] },
        reader,
        TEST_TRACE,
      ),
    );

    expect(out.occasions).toEqual([
      {
        campaignId: dropped.uuid,
        context: 'stream_fate',
        scopeId: IDS.scope,
        subjectId: IDS.carol,
        subjectOutcome: 'dropped',
        mentorId: IDS.mentor,
        openedAt: dropped.createdAt,
      },
    ]);
  });
});
