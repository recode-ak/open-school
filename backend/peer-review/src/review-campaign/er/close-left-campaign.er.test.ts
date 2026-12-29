import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PeerReviewModuleDef,
  type ReviewCampaignState,
} from '@o-scl/domain/peer-review';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import type { EnvelopeOf } from 'dmg-core/app';
import {
  expectIdempotentReaction,
  expectOk,
  TEST_NOW,
  testAppContext,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { CloseLeftCampaignEr } from './close-left-campaign.er';

// Возврат студента закрывает окно «ушёл» этой пары:
// кампания `completed` и чужие пары не затрагиваются, события не публикуются.

const SCOPE = '11111111-1111-4111-8111-111111111111';
const OTHER_SCOPE = '11111111-1111-4111-8111-111111111112';
const SUBJECT = '77777777-7777-4777-8777-777777777777';
const OTHER_SUBJECT = '77777777-7777-4777-8777-777777777778';
const MENTOR = '66666666-6666-4666-8666-666666666666';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let ctx: ReturnType<typeof testAppContext>;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  ctx = testAppContext();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
});

const makeEr = () =>
  new CloseLeftCampaignEr(
    reviewDeps({ app: ctx.app, campaigns, reviews, polis, taskTurns }),
    PeerReviewModuleDef,
  );

/** Кампания пары: окно открыто на 2 суток после `TEST_NOW`, если не сказано иное. */
const seeded = (
  subjectOutcome: 'completed_passed' | 'dropped' | 'never_started',
  over: Partial<ReviewCampaignState> = {},
): ReviewCampaignState =>
  campaign({
    scopeId: SCOPE,
    subjectId: SUBJECT,
    createdAt: TEST_NOW - DAY,
    expiresAt: TEST_NOW + 2 * DAY,
    participants: [],
    payload: { subjectOutcome, mentorId: MENTOR },
    ...over,
  });

function reinstated(
  streamId = SCOPE,
  userId = SUBJECT,
): EnvelopeOf<typeof StudentEvents.reinstated> {
  return {
    ...StudentEvents.reinstated.make({ studentId: STUDENT, userId, streamId }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  };
}

const saved = (): ReviewCampaignState[] =>
  structuredClone([...campaigns.saved]);

describe('CloseLeftCampaignEr — закрытие окна «ушёл»', () => {
  it('открытая «ушёл» — одна запись: expiresAt = now, версия +1, остальное прежнее, событий нет', async () => {
    const left = seeded('dropped');
    campaigns.seed(left);

    expectOk(await makeEr().handle(reinstated()));

    expect(saved()).toEqual([
      {
        ...left,
        expiresAt: TEST_NOW,
        updatedAt: TEST_NOW,
        version: left.version + 1,
      },
    ]);
    // Окно читают по времени — события нет.
    expect(ctx.published).toEqual([]);
  });

  it('окно уже закрыто естественно — Ok без записи, expiresAt не перезаписан', async () => {
    campaigns.seed(seeded('dropped', { expiresAt: TEST_NOW - 1 }));

    expectOk(await makeEr().handle(reinstated()));

    expect(saved()).toEqual([]);
  });

  it('кампании пары нет — Ok без записи', async () => {
    expectOk(await makeEr().handle(reinstated()));

    expect(saved()).toEqual([]);
    expect(ctx.published).toEqual([]);
  });

  it('«завершил» и «ушёл» одной пары — закрывается только «ушёл»', async () => {
    const left = seeded('dropped');
    campaigns.seed(seeded('completed_passed'), left);

    expectOk(await makeEr().handle(reinstated()));

    expect(saved().map((c) => c.uuid)).toEqual([left.uuid]);
  });

  it('повтор с новым eventId — без записей и событий (D-47)', async () => {
    campaigns.seed(seeded('dropped'));
    const er = makeEr();
    await expectIdempotentReaction({
      event: reinstated(),
      deliver: (event) => er.handle(event),
      published: ctx.published,
      state: () => saved(),
    });
  });
});

// Ушедший до старта записался снова в наборе (Ф3 leave-return, П-4а): событие
// — `enrolled` той же записи, окно «ушёл» закрывается так же, как при
// возврате. У новой записи кампании «ушёл» нет — ничего не пишется.
function enrolled(
  streamId = SCOPE,
  userId = SUBJECT,
): EnvelopeOf<typeof StudentEvents.enrolled> {
  return {
    ...StudentEvents.enrolled.make({
      studentId: STUDENT,
      userId,
      streamId,
      moduleId: '88888888-8888-4888-8888-888888888888',
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-2' },
    correlationId: 'c-2',
  };
}

describe('CloseLeftCampaignEr — записался снова в наборе (enrolled)', () => {
  it('открытая «ушёл» пары — закрыта в момент записи', async () => {
    const left = seeded('never_started');
    campaigns.seed(left);

    expectOk(await makeEr().handle(enrolled()));

    expect(saved()).toEqual([
      {
        ...left,
        expiresAt: TEST_NOW,
        updatedAt: TEST_NOW,
        version: left.version + 1,
      },
    ]);
  });

  it('новая запись: кампании пары нет — Ok без записи', async () => {
    campaigns.seed(seeded('dropped', { subjectId: OTHER_SUBJECT }));

    expectOk(await makeEr().handle(enrolled()));

    expect(saved()).toEqual([]);
  });
});

describe('CloseLeftCampaignEr — дела окна в polis', () => {
  const cancelled = (kind: string, key: string) => [
    'closeAppTask',
    { kind: `peer-review.${kind}`, key, outcome: 'cancelled' },
  ];

  it('оба дела отменены под очередью; написанное уже закрыто — его не трогает', async () => {
    const left = seeded('dropped');
    campaigns.seed(left);
    await makeEr().handle(reinstated());

    expect(polis.written).toEqual([
      cancelled('mentorReview', left.uuid),
      cancelled('subjectReviews', left.uuid),
    ] as never);
    expect(taskTurns.taken).toEqual(['tasks']);

    polis.written.length = 0;
    const other = seeded('dropped', { uuid: crypto.randomUUID() });
    campaigns = new ReviewCampaignRepoFake().seed(other);
    const wrote = [{ authorId: SUBJECT, recipientId: MENTOR }];
    reviews.seed(...factReviews(wrote, other.uuid));
    await makeEr().handle(reinstated());

    expect(polis.written).toEqual([
      cancelled('mentorReview', other.uuid),
    ] as never);
  });

  it('polis молчит — окно всё равно закрыто, в журнале предупреждение', async () => {
    campaigns.seed(seeded('dropped'));
    polis.silence();

    expectOk(await makeEr().handle(reinstated()));

    expect(saved()).toMatchObject([{ expiresAt: TEST_NOW }]);
    expect(ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        message: 'Дела закрытого окна отзывов остались в polis: закроет сверка',
      }),
    );
  });

  it('окно уже закрылось — polis не нужен', async () => {
    campaigns.seed(seeded('dropped', { expiresAt: TEST_NOW - 1 }));

    expectOk(await makeEr().handle(reinstated()));

    expect(polis.written).toEqual([]);
  });
});
