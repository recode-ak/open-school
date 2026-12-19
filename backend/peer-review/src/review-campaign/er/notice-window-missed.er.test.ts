import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { TaskEvents } from '@o-scl/domain/task/contract';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, TEST_NOW, testAppContext } from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { NoticeWindowMissedEr } from './notice-window-missed.er';

// В4-A (п2 Ф2): окно отзывов закрылось сроком — модуль задач закрыл дело
// «истекло» и выпустил `task.task.expired`. Реакция отзывов считает, сколько
// написал исполнитель дела, и при недописанном — `windowMissed` ему одному.
// Ветки «кто не написал» — тест `ReviewCampaignAr.noticeMissed`; здесь —
// проводка: вид дела, окно из refs, счёт написанного, запись окна.

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let ctx: ReturnType<typeof testAppContext>;

/** Окно «завершил» alice, закрылось 5 ч назад; адресаты alice — bob, carol и ментор. */
const closed = campaign({
  createdAt: TEST_NOW - 7 * DAY - 5 * 60 * 60 * 1000,
  participants: [IDS.bob, IDS.carol],
});

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  ctx = testAppContext({ at: TEST_NOW });
  campaigns.seed(closed);
});

const er = () =>
  new NoticeWindowMissedEr(
    { app: ctx.app, facades: new ModuleFacades(), campaigns, reviews },
    PeerReviewModuleDef,
  );

const expired = (kind: string, executorId: string, campaignId = closed.uuid) =>
  ({
    ...TaskEvents.expired.make({
      kind,
      key: campaignId,
      refs: { campaignId, streamId: IDS.scope, subjectId: IDS.alice },
      executorId,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: crypto.randomUUID(),
    cause: { kind: 'job', job: 'remindTasks', runId: 'run-1' },
    correlationId: 'c-1',
  }) as const;

const missed = () =>
  ctx.published
    .filter((e) => e.name === 'peer-review.review-campaign.windowMissed')
    .map((e) => e.payload);

describe('NoticeWindowMissedEr', () => {
  it('дело ментора истекло, отзыв о подопечном не написан → windowMissed ментору, окно записано', async () => {
    expectOk(await er().handle(expired(mentorReview, IDS.mentor)));

    expect(missed()).toEqual([
      {
        campaignId: closed.uuid,
        userId: IDS.mentor,
        role: 'mentor',
        streamId: IDS.scope,
        subjectId: IDS.alice,
        closedAt: closed.expiresAt,
        written: 0,
        total: 1,
      },
    ]);
    expect(campaigns.saved.map((c) => c.uuid)).toEqual([closed.uuid]);
  });

  it('дело субъекта истекло, написано 1 из 3 → windowMissed с написанным', async () => {
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.alice, recipientId: IDS.bob }],
        closed.uuid,
      ),
    );

    expectOk(await er().handle(expired(subjectReviews, IDS.alice)));

    expect(missed()).toEqual([
      expect.objectContaining({ userId: IDS.alice, written: 1, total: 3 }),
    ]);
  });

  it('субъект написал всем — ни события, ни записи', async () => {
    reviews.seed(
      ...factReviews(
        [IDS.bob, IDS.carol, IDS.mentor].map((recipientId) => ({
          authorId: IDS.alice,
          recipientId,
        })),
        closed.uuid,
      ),
    );

    expectOk(await er().handle(expired(subjectReviews, IDS.alice)));

    expect(missed()).toEqual([]);
    expect(campaigns.saved).toEqual([]);
  });

  it('дело чужого вида (заявка в поток) — окно не читается, ничего', async () => {
    expectOk(
      await er().handle(
        expired(STREAM_TASK_KINDS.enrollmentRequest, IDS.mentor),
      ),
    );

    expect(missed()).toEqual([]);
    expect(campaigns.saved).toEqual([]);
  });

  it('окна нет — ok, ничего', async () => {
    expectOk(
      await er().handle(expired(mentorReview, IDS.mentor, crypto.randomUUID())),
    );

    expect(missed()).toEqual([]);
  });
});
