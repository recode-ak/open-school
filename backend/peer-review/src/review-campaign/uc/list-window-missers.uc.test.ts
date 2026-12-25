import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { type Identified, SystemCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { ListWindowMissersUc } from './list-window-missers.uc';

// В4-A (п2 Ф2): окно отзывов закрылось сроком — задача исполнителя закрыта
// «истекло». Получатели сообщения о закрытом окне — не написавшие всем
// (`ReviewCampaignAr.missedBy`, ветки — тест домена); здесь — проводка: вид
// задачи, окно из refs, счёт написанного. Окно не пишется: ментор и субъект
// одного окна в одном прогоне получают оба (ревью Ф2, V1).

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;

/** Окно «завершил» alice, закрылось 5 ч назад; адресаты alice — bob, carol и ментор. */
const closed = campaign({
  createdAt: TEST_NOW - 7 * DAY - 5 * 60 * 60 * 1000,
  participants: [IDS.bob, IDS.carol],
});

const system = new SystemCaller<Identified>({
  kind: 'app',
  module: 'probe',
  name: 'probe',
});

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  campaigns.seed(closed);
});

const ask = async (
  kind: string,
  executorId: string,
  campaignId = closed.uuid,
) => {
  const { app } = testAppContext({ at: TEST_NOW });
  return expectOk(
    await new ListWindowMissersUc(
      { app, facades: new ModuleFacades(), campaigns, reviews },
      PeerReviewModuleDef,
    ).handle(
      {
        kind,
        refs: { campaignId, streamId: IDS.scope, subjectId: IDS.alice },
        executorId,
      },
      system,
      TEST_TRACE,
    ),
  );
};

describe('ListWindowMissersUc', () => {
  it('ментор и субъект одного окна не написали — оба получатели, окно не записано', async () => {
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.alice, recipientId: IDS.bob }],
        closed.uuid,
      ),
    );

    expect(await ask(mentorReview, IDS.mentor)).toEqual([
      { userId: IDS.mentor },
    ]);
    expect(await ask(subjectReviews, IDS.alice)).toEqual([
      { userId: IDS.alice },
    ]);
    expect(campaigns.saved).toEqual([]);
  });

  it('субъект написал всем — никому', async () => {
    reviews.seed(
      ...factReviews(
        [IDS.bob, IDS.carol, IDS.mentor].map((recipientId) => ({
          authorId: IDS.alice,
          recipientId,
        })),
        closed.uuid,
      ),
    );

    expect(await ask(subjectReviews, IDS.alice)).toEqual([]);
  });

  it('задача чужого вида (заявка в поток) — никому', async () => {
    expect(await ask(STREAM_TASK_KINDS.enrollmentRequest, IDS.mentor)).toEqual(
      [],
    );
  });

  it('окна нет — никому', async () => {
    expect(await ask(mentorReview, IDS.mentor, crypto.randomUUID())).toEqual(
      [],
    );
  });
});
