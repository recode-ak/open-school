import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PeerReviewModuleDef,
  type ReviewCampaignState,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { CoreErrors } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, testAppContext } from 'dmg-core/testing';
import { polisOf, reviewDeps } from '../../peer-review.fixture';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS, T0 } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { SyncReviewTasksJob } from './sync-review-tasks.job';

// Сверка дел окон отзывов с polis: живые окна — полным списком, дела истёкших —
// «срок вышел». Кого ждёт окно — `ReviewCampaignTasks`, правило проверено там.

const HOUR = 60 * 60 * 1000;
/** 15:00 по школе. */
const AT = T0 + 2 * DAY;
/** 2:00 по школе. */
const NIGHT = AT + 11 * HOUR;
/** Утро после неё, 9:00. */
const MORNING = NIGHT + 7 * HOUR;
const mentorReview = 'peer-review.mentorReview';
const subjectReviews = 'peer-review.subjectReviews';

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
  ctx = testAppContext({ at: AT });
});

const run = async () =>
  expectOk(
    await new SyncReviewTasksJob(
      reviewDeps({ app: ctx.app, campaigns, reviews, polis, taskTurns }),
      PeerReviewModuleDef,
    ).handle(Trace.forJob(SyncReviewTasksJobDef)),
  );
const lines = (level: string) =>
  ctx.logs.flatMap((l) => (l.level === level ? [l.message] : []));

/** Живое окно alice: адресаты субъекта — bob и ментор (2). */
const live = campaign({ createdAt: T0, participants: [IDS.bob] });
/** Окно, закрывшееся час назад. */
const expired: ReviewCampaignState = campaign({
  scopeId: IDS.scope2,
  createdAt: AT - 3 * DAY - HOUR,
});
const row = (text: string, personId: string) => ({
  ...{ key: live.uuid, text, personIds: [personId], since: T0 },
  refs: {
    ...{ campaignId: live.uuid, streamId: IDS.scope },
    subjectId: IDS.alice,
  },
  ...{ polisId: polisOf(IDS.scope), expiresAt: live.expiresAt },
});

describe('SyncReviewTasksJob', () => {
  it('живое окно — полный громкий список каждого вида, под одной очередью', async () => {
    campaigns.seed(live, expired);
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.alice, recipientId: IDS.bob }],
        live.uuid,
      ),
    );

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(polis.written).toEqual([
      [
        'syncAppTasks',
        {
          kind: mentorReview,
          items: [row('Написать отзыв о студенте', IDS.mentor)],
        },
      ],
      [
        'syncAppTasks',
        {
          kind: subjectReviews,
          items: [row('Написать отзывы после потока', IDS.alice)],
        },
      ],
    ]);
    expect(taskTurns.taken).toEqual(['tasks']);
    expect(lines('info')).toEqual([
      'Сверка задач: открыто 1, закрыто 0',
      'Сверка задач: открыто 1, закрыто 0',
    ]);
  });

  it('окно истекло — дело закрыто по сроку, а не отменой', async () => {
    campaigns.seed(expired);
    polis.seed({
      kind: subjectReviews,
      key: expired.uuid,
      personIds: [IDS.alice],
      since: expired.createdAt,
      expiresAt: expired.expiresAt,
    });

    await run();

    expect(polis.written).toContainEqual([
      'closeAppTask',
      { kind: subjectReviews, key: expired.uuid, outcome: 'expired' },
    ]);
    expect(polis.opened()).toEqual([]);
  });

  it('ночью истёкшее ждёт девяти, остальное сверяется', async () => {
    ctx = testAppContext({ at: NIGHT });
    campaigns.seed(live, expired);
    polis.seed(
      {
        kind: subjectReviews,
        key: expired.uuid,
        personIds: [IDS.alice],
        since: expired.createdAt,
        expiresAt: expired.expiresAt,
      },
      { kind: subjectReviews, key: 'лишнее', personIds: [IDS.alice] },
    );
    const keys = () => polis.opened().map(({ kind, key }) => [kind, key]);

    await run();

    expect(polis.written.map(([name]) => name)).toEqual([
      'syncAppTasks',
      'syncAppTasks',
    ]);
    expect(keys()).toEqual([
      [subjectReviews, expired.uuid],
      [mentorReview, live.uuid],
      [subjectReviews, live.uuid],
    ]);

    ctx = testAppContext({ at: MORNING });
    await run();

    expect(polis.written).toContainEqual([
      'closeAppTask',
      { kind: subjectReviews, key: expired.uuid, outcome: 'expired' },
    ]);
    expect(keys()).toEqual([
      [mentorReview, live.uuid],
      [subjectReviews, live.uuid],
    ]);
  });

  it('написано всем, а дело осталось — сверка закрывает; перемен нет — молчит', async () => {
    campaigns.seed(live);
    reviews.seed(
      ...factReviews(
        [
          { authorId: IDS.mentor, recipientId: IDS.alice },
          { authorId: IDS.alice, recipientId: IDS.bob },
          { authorId: IDS.alice, recipientId: IDS.mentor },
        ],
        live.uuid,
      ),
    );
    polis.seed({ kind: mentorReview, key: live.uuid, personIds: [IDS.mentor] });

    await run();
    await run();

    expect(polis.opened()).toEqual([]);
    expect(lines('info')).toEqual(['Сверка задач: открыто 0, закрыто 1']);
  });

  it('отказал один вид — другой сведён', async () => {
    campaigns.seed(live);
    polis.refuse(CoreErrors.SERVER_INTERNAL.make(), mentorReview);

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(polis.opened()).toMatchObject([
      { kind: subjectReviews, personIds: [IDS.alice] },
    ]);
  });

  it('polis молчит — оба вида не прошли, в журнале ошибки', async () => {
    polis.silence();

    expect(await run()).toEqual({ processed: 0, failed: 2 });
    expect(lines('error')).toHaveLength(2);
  });
});
