import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef, ReviewEvents } from '@o-scl/domain/peer-review';
import {
  REVIEW_TEXT_MAX_LENGTH,
  REVIEW_TEXT_MIN_LENGTH,
} from '@o-scl/domain/peer-review/contract';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { CoreErrors, type Identified, UserCaller } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { campaign } from '../../review-campaign/review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../../review-campaign/review-campaign.repo.fake';
import {
  CAMPAIGN_ID,
  DAY,
  HOUR,
  IDS,
  review,
  T0,
  TEXT,
} from '../review.fixture';
import { ReviewRepoFake } from '../review.repo.fake';
import { CreateReviewUc } from './create-review.uc';

// authorId — из субъекта; отказы — Result; порядок: право → окно → адресат; длина текста — схемой входа, раньше правил.

const as = (uuid: string) => new UserCaller<Identified>({ uuid });
/** Не кратно минуте: проверяет, что createdAt не усекается. */
const AT = T0 + 90_000;
const EXPIRES = T0 + 3 * DAY;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let ctx: ReturnType<typeof testAppContext>;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake().seed(
    campaign({ uuid: CAMPAIGN_ID }),
  );
  reviews = new ReviewRepoFake();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
});

function makeUc(at = AT) {
  ctx = testAppContext({ at });
  return new CreateReviewUc(
    reviewDeps({ app: ctx.app, campaigns, reviews, polis, taskTurns }),
    PeerReviewModuleDef,
  );
}

const write = (
  authorId: string,
  recipientId: string,
  text = TEXT,
  at = AT,
  campaignId = CAMPAIGN_ID,
) =>
  makeUc(at).handle(
    { campaignId, recipientId, text },
    as(authorId),
    TEST_TRACE,
  );

/** Что записано через `save` за вызов UC. */
const stored = () => reviews.saved;

const created = () =>
  ctx.published.filter((e) => e.name === ReviewEvents.created.name);

const rewritten = () =>
  ctx.published.filter((e) => e.name === ReviewEvents.rewritten.name);

describe('CreateReviewUc — первая запись', () => {
  it('субъект пишет ментору: снимки из кампании, отзыв сохранён', async () => {
    const res = expectOk(await write(IDS.alice, IDS.mentor));

    expect(res).toMatchObject({
      campaignId: CAMPAIGN_ID,
      recipientId: IDS.mentor,
    });
    const [saved, ...rest] = stored();
    expect(rest).toEqual([]);
    expect(saved).toMatchObject({
      uuid: res.reviewId,
      scopeId: IDS.scope,
      campaignId: CAMPAIGN_ID,
      authorId: IDS.alice,
      direction: 'student_mentor',
      authorOutcome: 'completed_passed',
      recipientId: IDS.mentor,
      text: TEXT,
      createdAt: AT,
      updatedAt: AT,
      version: 0,
    });
  });
});

describe('CreateReviewUc — перезапись пары', () => {
  const existing = review({
    uuid: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000000',
    createdAt: T0 + HOUR,
  });
  beforeEach(() => {
    reviews.seed(existing);
  });

  it('меняются только text и updatedAt; uuid, createdAt, направление, исход сохраняются; version растёт', async () => {
    const res = expectOk(await write(IDS.alice, IDS.mentor));

    expect(res.reviewId).toBe(existing.uuid);
    const all = stored();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      uuid: existing.uuid,
      createdAt: existing.createdAt,
      updatedAt: AT,
      text: TEXT,
      direction: 'student_mentor',
      authorOutcome: 'completed_passed',
      version: 1,
    });
  });

  it('Д-2. другой текст — одно событие rewritten, created нет', async () => {
    expectOk(await write(IDS.alice, IDS.mentor));
    expect(created()).toEqual([]);
    expect(rewritten()).toHaveLength(1);
    expect(rewritten()[0]?.payload).toMatchObject({
      reviewId: existing.uuid,
      authorId: IDS.alice,
      recipientId: IDS.mentor,
    });
  });

  it('Д-2. тот же текст — событий нет', async () => {
    expectOk(await write(IDS.alice, IDS.mentor, existing.text));
    expect(created()).toEqual([]);
    expect(rewritten()).toEqual([]);
  });
});

describe('CreateReviewUc — порядок правил: окно → адресат', () => {
  it('окно закрыто и адресат недопустим — WINDOW_CLOSED', async () => {
    expectErr(
      await write(IDS.alice, IDS.carol, TEXT, EXPIRES),
      'REVIEW_WINDOW_CLOSED',
    );
  });
});

describe('CreateReviewUc — пределы текста (схема входа)', () => {
  it.each([
    ['MIN - 1', REVIEW_TEXT_MIN_LENGTH - 1],
    ['MAX + 1', REVIEW_TEXT_MAX_LENGTH + 1],
  ])(
    'длина %s (%d) — INPUT_VALIDATION, без записи и события',
    async (_name, length) => {
      expectErr(
        await write(IDS.alice, IDS.mentor, 'я'.repeat(length)),
        'INPUT_VALIDATION',
      );
      expect(stored()).toEqual([]);
      expect(created()).toEqual([]);
    },
  );

  it.each([
    ['MIN', REVIEW_TEXT_MIN_LENGTH],
    ['MAX', REVIEW_TEXT_MAX_LENGTH],
  ])('длина %s (%d) — запись и событие', async (_name, length) => {
    expectOk(await write(IDS.alice, IDS.mentor, 'я'.repeat(length)));
    expect(stored()).toHaveLength(1);
    expect(created()).toHaveLength(1);
  });
});

describe('CreateReviewUc — кампания', () => {
  it('кампания не найдена — REVIEW_CAMPAIGN_NOT_FOUND (not_found)', async () => {
    const missing = '3bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const error = expectErr(
      await write(IDS.alice, IDS.mentor, TEXT, AT, missing),
      'REVIEW_CAMPAIGN_NOT_FOUND',
    );
    expect(error.payload).toEqual({ campaignId: missing });
  });
});

describe('CreateReviewUc — дело автора в polis', () => {
  const { alice, bob, mentor } = IDS;
  const closed = (kind: string) => [
    ['closeAppTask', { kind, key: CAMPAIGN_ID, outcome: 'done' }],
  ];

  it('ментор написал о студенте — закрыто как сделанное, под очередью', async () => {
    expectOk(await write(mentor, alice));

    expect(polis.written).toEqual(closed('peer-review.mentorReview') as never);
    expect(taskTurns.taken).toEqual(['tasks']);
  });

  it('студент написал не всем — polis не нужен; всем — дело закрыто', async () => {
    polis.silence();
    expectOk(await write(alice, bob));
    polis.recover();

    expectOk(await write(alice, mentor));

    expect(polis.written).toEqual(
      closed('peer-review.subjectReviews') as never,
    );
  });

  it('polis молчит — последний отзыв не записан; перезапись его не ждёт', async () => {
    polis.silence();

    expectErr(await write(mentor, alice), 'SERVICE_UNAVAILABLE');
    expect(stored()).toEqual([]);
    expect(created()).toEqual([]);

    reviews.seed(review({ authorId: mentor, recipientId: alice }));
    expectOk(await write(mentor, alice));
  });

  it('polis закрыть дело отказался — отзыв записан, в журнале ошибка', async () => {
    polis.refuse(CoreErrors.SERVER_INTERNAL.make());

    expectOk(await write(mentor, alice));

    expect(stored()).toHaveLength(1);
    expect(ctx.logs).toMatchObject([
      { level: 'error', meta: { key: CAMPAIGN_ID, code: 'SERVER_INTERNAL' } },
    ]);
  });
});
