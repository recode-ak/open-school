import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
  type ReviewCampaignState,
  ReviewEvents,
} from '@o-scl/domain/peer-review';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
} from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { CloseReviewTasksEr } from './close-review-tasks.er';

// Т3 Ф6 П-7: задачи окна уходят по таблице брифа § 5.3 — отзыв ментора
// закрывает его задачу, отзыв субъекта — свою, только когда написано всем
// адресатам; возврат студента снимает обе задачи окна «ушёл».

const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseReviewTasksEr(
    {
      app: testAppContext().app,
      facades: new ModuleFacades([tasks]),
      campaigns,
      reviews,
    },
    PeerReviewModuleDef,
  );

const meta = (aggregateId: string) =>
  ({
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as const;

/** Окно «завершил» alice: адресаты субъекта — bob, carol и ментор (3). */
const completedWindow = campaign({
  createdAt: TEST_NOW - DAY,
  participants: [IDS.bob, IDS.carol],
});

/** Окно «ушёл» alice: адресат субъекта — только ментор. */
const leftWindow = (over: Partial<ReviewCampaignState> = {}) =>
  campaign({
    createdAt: TEST_NOW - DAY,
    participants: [],
    payload: { subjectOutcome: 'dropped', mentorId: IDS.mentor },
    ...over,
  });

const written = (authorId: string, recipientId: string) =>
  ({
    ...ReviewEvents.created.make({
      reviewId: crypto.randomUUID(),
      campaignId: completedWindow.uuid,
      scopeId: IDS.scope,
      authorId,
      recipientId,
      direction: authorId === IDS.mentor ? 'mentor_student' : 'student_student',
    }),
    ...meta(completedWindow.uuid),
  }) as const;

const reinstated = () =>
  ({
    ...StudentEvents.reinstated.make({
      studentId: STUDENT,
      userId: IDS.alice,
      streamId: IDS.scope,
    }),
    ...meta(STUDENT),
  }) as const;

const closes = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);

describe('CloseReviewTasksEr — отзыв записан', () => {
  beforeEach(() => campaigns.seed(completedWindow));

  it('автор — ментор окна → «Отзыв о подопечном» решено; задача субъекта не тронута', async () => {
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.mentor, recipientId: IDS.alice }],
        completedWindow.uuid,
      ),
    );

    expectOk(await er().handle(written(IDS.mentor, IDS.alice)));

    expect(closes()).toEqual([
      [
        'closeTasks',
        { kind: mentorReview, key: completedWindow.uuid, outcome: 'done' },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
  });

  it.each([
    ['1 из 3', [IDS.bob]],
    ['2 из 3', [IDS.bob, IDS.mentor]],
  ])('автор — субъект, написано %s → вызова нет', async (_, recipients) => {
    reviews.seed(
      ...factReviews(
        recipients.map((recipientId) => ({ authorId: IDS.alice, recipientId })),
        completedWindow.uuid,
      ),
    );

    expectOk(await er().handle(written(IDS.alice, IDS.bob)));

    expect(closes()).toEqual([]);
  });

  it('автор — субъект, написано 3 из 3 → «Отзывы после потока» решено; задача ментора не тронута', async () => {
    reviews.seed(
      ...factReviews(
        [IDS.bob, IDS.carol, IDS.mentor].map((recipientId) => ({
          authorId: IDS.alice,
          recipientId,
        })),
        completedWindow.uuid,
      ),
    );

    expectOk(await er().handle(written(IDS.alice, IDS.mentor)));

    expect(closes()).toEqual([
      [
        'closeTasks',
        { kind: subjectReviews, key: completedWindow.uuid, outcome: 'done' },
      ],
    ]);
  });

  it('кампании нет → ok без вызова', async () => {
    campaigns = new ReviewCampaignRepoFake();

    expectOk(await er().handle(written(IDS.mentor, IDS.alice)));

    expect(closes()).toEqual([]);
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(
      await er().handle(written(IDS.mentor, IDS.alice)),
      'SERVER_INTERNAL',
    );
  });
});

describe('CloseReviewTasksEr — возврат студента', () => {
  it('окно «ушёл» пары есть → обе задачи окна отменены', async () => {
    const left = leftWindow();
    campaigns.seed(left);

    expectOk(await er().handle(reinstated()));

    expect(closes()).toEqual([
      [
        'closeTasks',
        { kind: mentorReview, key: left.uuid, outcome: 'cancelled' },
      ],
      [
        'closeTasks',
        { kind: subjectReviews, key: left.uuid, outcome: 'cancelled' },
      ],
    ]);
  });

  it('окна «ушёл» нет → вызова нет; окно «завершил» вернувшегося не трогается', async () => {
    campaigns.seed(completedWindow);

    expectOk(await er().handle(reinstated()));

    expect(closes()).toEqual([]);
  });

  it('окно «ушёл» другого потока → вызова нет', async () => {
    campaigns.seed(leftWindow({ scopeId: IDS.scope2 }));

    expectOk(await er().handle(reinstated()));

    expect(closes()).toEqual([]);
  });
});

// Ушедший до старта записался снова в наборе (Ф3 leave-return, П-4а): событие
// — `enrolled` той же записи; задачи окна «ушёл» снимаются, как при возврате.
// У новой записи окна «ушёл» нет — вызова нет.
const enrolled = () =>
  ({
    ...StudentEvents.enrolled.make({
      studentId: STUDENT,
      userId: IDS.alice,
      streamId: IDS.scope,
      moduleId: '88888888-8888-4888-8888-888888888888',
    }),
    ...meta(STUDENT),
  }) as const;

describe('CloseReviewTasksEr — записался снова в наборе (enrolled)', () => {
  it('окно «ушёл» пары есть → обе задачи окна отменены', async () => {
    const left = leftWindow({
      payload: { subjectOutcome: 'never_started', mentorId: IDS.mentor },
    });
    campaigns.seed(left);

    expectOk(await er().handle(enrolled()));

    expect(closes()).toEqual([
      [
        'closeTasks',
        { kind: mentorReview, key: left.uuid, outcome: 'cancelled' },
      ],
      [
        'closeTasks',
        { kind: subjectReviews, key: left.uuid, outcome: 'cancelled' },
      ],
    ]);
  });

  it('новая запись: окна «ушёл» нет → вызова нет', async () => {
    expectOk(await er().handle(enrolled()));

    expect(closes()).toEqual([]);
  });
});
