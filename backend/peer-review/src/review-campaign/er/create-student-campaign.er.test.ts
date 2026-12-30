import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PeerReviewModuleDef,
  ReviewCampaignEvents,
  type ReviewCampaignState,
} from '@o-scl/domain/peer-review';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  GetStreamMembersUcDef,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, ok } from 'dmg-core';
import type { EnvelopeOf } from 'dmg-core/app';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
} from 'dmg-core/testing';
import { polisOf, reviewDeps, windowId } from '../../peer-review.fixture';
import { campaign, DAY } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { CreateStudentCampaignEr } from './create-student-campaign.er';

// Состав потока — StubFacade над GetStreamMembersUcDef (ARC-06).

const SCOPE = '11111111-1111-4111-8111-111111111111';
const SUBJECT = '77777777-7777-4777-8777-777777777777';
const MENTOR = '66666666-6666-4666-8666-666666666666';
const LIVE = '22222222-2222-4222-8222-222222222222';
const DONE = '33333333-3333-4333-8333-333333333333';
const DROP = '44444444-4444-4444-8444-444444444444';
const NEVER = '88888888-8888-4888-8888-888888888888';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

type Status = 'enrolled' | 'active' | 'abandoned' | 'advanced' | 'not_advanced';
const member = (userId: string, status: Status, neverStarted = false) => ({
  studentId: crypto.randomUUID(),
  userId,
  status,
  neverStarted,
  inProgress: status === 'active' || status === 'enrolled',
});
const fullMembers = (subject = member(SUBJECT, 'advanced')) =>
  streamMembersOf({
    mentorId: MENTOR,
    students: [
      subject,
      member(LIVE, 'active'),
      member(DONE, 'not_advanced'),
      member(DROP, 'abandoned'),
      member(NEVER, 'abandoned', true),
    ],
  });

let campaigns: ReviewCampaignRepoFake;
let streams: StubFacade<typeof StreamModuleDef>;
let ctx: ReturnType<typeof testAppContext>;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  streams = new StubFacade(StreamModuleDef).answer(GetStreamMembersUcDef, () =>
    ok(fullMembers()),
  );
  ctx = testAppContext();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
});

const makeEr = () =>
  new CreateStudentCampaignEr(
    reviewDeps({
      app: ctx.app,
      facades: [streams],
      campaigns,
      polis,
      taskTurns,
    }),
    PeerReviewModuleDef,
  );

const envelope = {
  eventId: '',
  occurredAt: TEST_NOW,
  aggregateId: STUDENT,
  cause: { kind: 'request', requestId: 'r-1' },
  correlationId: 'c-1',
} as const;

function completed(
  outcome: 'advanced' | 'not_advanced' = 'advanced',
): EnvelopeOf<typeof StudentEvents.completed> {
  return {
    ...StudentEvents.completed.make({
      studentId: STUDENT,
      userId: SUBJECT,
      streamId: SCOPE,
      moduleId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      outcome,
    }),
    ...envelope,
    eventId: crypto.randomUUID(),
  };
}

function abandoned(
  userId: string = SUBJECT,
  studentId: string = STUDENT,
  streamId: string = SCOPE,
): EnvelopeOf<typeof StudentEvents.abandoned> {
  return {
    ...StudentEvents.abandoned.make({
      studentId,
      userId,
      streamId,
      who: 'self',
      cause: 'voluntary',
    }),
    ...envelope,
    aggregateId: studentId,
    eventId: crypto.randomUUID(),
  };
}

/** Кампания пары (SCOPE, SUBJECT), уже лежащая в хранилище. */
const seeded = (
  subjectOutcome: 'completed_passed' | 'completed_not_passed' | 'dropped',
) =>
  campaign({
    scopeId: SCOPE,
    subjectId: SUBJECT,
    participants: [],
    payload: { subjectOutcome, mentorId: MENTOR },
  });

/** Что записано через `save` за вызов ER. */
const stored = (): ReviewCampaignState[] =>
  structuredClone([...campaigns.saved]);

describe('CreateStudentCampaignEr — создание кампании', () => {
  it('student.completed → кампания stream_fate с ключом (scopeId, subjectId), окно — от часов', async () => {
    expectOk(await makeEr().handle(completed()));

    const [saved, ...rest] = stored();
    expect(rest).toEqual([]);
    expect(saved).toMatchObject({
      context: 'stream_fate',
      scopeId: SCOPE,
      subjectId: SUBJECT,
      createdAt: TEST_NOW,
      version: 0,
    });
  });

  it('«забросил»: пустой participants, исход dropped', async () => {
    expectOk(await makeEr().handle(abandoned()));
    const [saved] = stored();
    expect(saved?.participants).toEqual([]);
    expect(saved?.payload.subjectOutcome).toBe('dropped');
  });

  it('состав потока спрашивается у модуля stream по streamId события', async () => {
    expectOk(await makeEr().handle(completed()));
    expect(streams.received.map((c) => [c.def, c.input])).toEqual([
      [GetStreamMembersUcDef, { streamId: SCOPE }],
    ]);
  });

  it('публикует peer-review.review-campaign.created после сохранения, с данными для UI', async () => {
    expectOk(await makeEr().handle(completed()));

    const [saved] = stored();
    expect(ctx.published).toHaveLength(1);
    expect(ctx.published[0]).toMatchObject({
      name: ReviewCampaignEvents.created.name,
      aggregateId: saved?.uuid,
      payload: {
        campaignId: saved?.uuid,
        context: 'stream_fate',
        scopeId: SCOPE,
        subjectId: SUBJECT,
        mentorId: MENTOR,
        subjectOutcome: 'completed_passed',
      },
    });
  });
});

// Т3 Ф6 П-5: кампания запоминает, как кончилась учёба — итог модуля из
// `completed`, «перестал учиться» по `abandoned` не от самого студента.
describe('CreateStudentCampaignEr — снимок окончания учёбы', () => {
  it('completed {outcome: not_advanced} → moduleOutcome not_advanced, leftBy нет', async () => {
    expectOk(await makeEr().handle(completed('not_advanced')));

    const [saved] = stored();
    expect(saved?.payload).toEqual({
      subjectOutcome: 'completed_not_passed',
      mentorId: MENTOR,
      moduleOutcome: 'not_advanced',
    });
  });

  it.each([
    ['platform', 'stopped'],
    ['self', 'self'],
  ] as const)(
    'abandoned {who: %s} → leftBy %s, moduleOutcome нет',
    async (who, leftBy) => {
      expectOk(
        await makeEr().handle({
          ...StudentEvents.abandoned.make({
            studentId: STUDENT,
            userId: SUBJECT,
            streamId: SCOPE,
            who,
            cause: who === 'self' ? 'voluntary' : 'inactivity',
          }),
          ...envelope,
          eventId: crypto.randomUUID(),
        }),
      );

      const [saved] = stored();
      expect(saved?.payload).toEqual({
        subjectOutcome: 'dropped',
        mentorId: MENTOR,
        leftBy,
      });
    },
  );
});

describe('CreateStudentCampaignEr — идемпотентность и деградация', () => {
  it('«ушёл» уже есть — abandoned: Ok без записи и без события', async () => {
    campaigns.seed(seeded('dropped'));

    expectOk(await makeEr().handle(abandoned()));

    expect(stored()).toEqual([]);
    expect(ctx.published).toEqual([]);
  });

  it('вернувшийся: «ушёл» есть — completed создаёт вторую кампанию пары с исходом по forCompleted', async () => {
    const left = seeded('dropped');
    campaigns.seed(left);

    expectOk(await makeEr().handle(completed('not_advanced')));

    const [created, ...rest] = stored();
    expect(rest).toEqual([]);
    expect(created).toMatchObject({
      scopeId: SCOPE,
      subjectId: SUBJECT,
      participants: [LIVE, DONE],
      payload: { subjectOutcome: 'completed_not_passed', mentorId: MENTOR },
    });
    expect(created?.uuid).not.toBe(left.uuid);
    expect(
      ctx.published.filter((e) => e.name === ReviewCampaignEvents.created.name),
    ).toHaveLength(1);
  });

  it('повтор с новым eventId — без записей и событий (D-47)', async () => {
    const er = makeEr();
    await expectIdempotentReaction({
      event: completed(),
      deliver: (event) => er.handle(event),
      published: ctx.published,
      state: () => stored(),
    });
  });

  it('состав потока недоступен — Ok, warn «Состав потока недоступен — кампания не создана», кампании нет', async () => {
    streams.answer(GetStreamMembersUcDef, () => ok(undefined));

    expectOk(await makeEr().handle(completed()));

    expect(stored()).toEqual([]);
    expect(ctx.published).toEqual([]);
    expect(ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        message: expect.stringContaining(
          'Состав потока недоступен — кампания не создана',
        ),
      }),
    );
  });

  it('отказ UC состава потока — отказ реакции, ничего не записано', async () => {
    streams.answer(GetStreamMembersUcDef, () =>
      CoreErrors.SERVER_INTERNAL.err(),
    );

    expectErr(await makeEr().handle(completed()), 'SERVER_INTERNAL');

    expect(stored()).toEqual([]);
    expect(ctx.published).toEqual([]);
  });
});

// Гонка реакций (leave-return Ф3, ответ на стоп, вариант A): событие ухода
// дошло, когда запись уже снова «зачислен» (записался в наборе) или «учится»
// (возвращён ментором), — окна «ушёл» нет, успех без записи.
describe('CreateStudentCampaignEr — ушедший уже вернулся к моменту реакции', () => {
  it.each(['enrolled', 'active'] as const)(
    'abandoned, а запись события в составе — %s: Ok без кампании и без события',
    async (status) => {
      streams.answer(GetStreamMembersUcDef, () =>
        ok(fullMembers({ ...member(SUBJECT, status), studentId: STUDENT })),
      );

      expectOk(await makeEr().handle(abandoned()));

      expect(stored()).toEqual([]);
      expect(ctx.published).toEqual([]);
    },
  );

  it('abandoned, запись события в составе — abandoned: кампания «ушёл» создана', async () => {
    streams.answer(GetStreamMembersUcDef, () =>
      ok(
        fullMembers({
          ...member(SUBJECT, 'abandoned', true),
          studentId: STUDENT,
        }),
      ),
    );

    expectOk(await makeEr().handle(abandoned()));

    expect(stored().map((c) => c.payload.subjectOutcome)).toEqual([
      'never_started',
    ]);
  });

  it('completed, запись события в составе — advanced (уже не «ушёл»): защита не для завершения, кампания «завершил» создана', async () => {
    streams.answer(GetStreamMembersUcDef, () =>
      ok(fullMembers({ ...member(SUBJECT, 'advanced'), studentId: STUDENT })),
    );

    expectOk(await makeEr().handle(completed()));

    expect(stored().map((c) => c.payload.subjectOutcome)).toEqual([
      'completed_passed',
    ]);
  });
});

describe('CreateStudentCampaignEr — две записи одного человека', () => {
  const SCOPE_B = '12121212-1212-4212-8212-121212121212';
  const STUDENT_B = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaabb';

  it('уход из потока A, затем из потока B: две кампании со своим scopeId и своим исходом; повтор события A третьей не создаёт', async () => {
    streams.answer(GetStreamMembersUcDef, (input) =>
      ok(
        input.streamId === SCOPE_B
          ? fullMembers(member(SUBJECT, 'abandoned', true))
          : fullMembers(member(SUBJECT, 'abandoned')),
      ),
    );
    const er = makeEr();
    const leftA = abandoned(SUBJECT, STUDENT, SCOPE);

    expectOk(await er.handle(leftA));
    expectOk(await er.handle(abandoned(SUBJECT, STUDENT_B, SCOPE_B)));
    expectOk(await er.handle({ ...leftA, eventId: crypto.randomUUID() }));

    expect(
      stored().map((c) => [c.scopeId, c.subjectId, c.payload.subjectOutcome]),
    ).toEqual([
      [SCOPE, SUBJECT, 'dropped'],
      [SCOPE_B, SUBJECT, 'never_started'],
    ]);
    expect(
      ctx.published.filter((e) => e.name === ReviewCampaignEvents.created.name),
    ).toHaveLength(2);
  });
});

describe('CreateStudentCampaignEr — дела об отзывах в polis', () => {
  const uuid = windowId({
    ...{ scopeId: SCOPE, subjectId: SUBJECT },
    fateKind: 'completed',
  });

  it('сначала два дела, громко и под очередью, потом окно с тем же id', async () => {
    let written = -1;
    campaigns.save = new Proxy(campaigns.save, {
      apply: (save, self, args) => {
        written = polis.written.length;
        return Reflect.apply(save, self, args);
      },
    });

    expectOk(await makeEr().handle(completed()));

    const common = {
      key: uuid,
      refs: { campaignId: uuid, streamId: SCOPE, subjectId: SUBJECT },
      polisId: polisOf(SCOPE),
      since: TEST_NOW,
      expiresAt: TEST_NOW + 3 * DAY,
    };
    expect(polis.written).toEqual([
      [
        'openAppTask',
        {
          ...common,
          kind: 'peer-review.mentorReview',
          text: 'Написать отзыв о студенте',
          personIds: [MENTOR],
        },
      ],
      [
        'openAppTask',
        {
          ...common,
          kind: 'peer-review.subjectReviews',
          text: 'Написать отзывы после потока',
          personIds: [SUBJECT],
        },
      ],
    ]);
    expect(written).toBe(2);
    expect(stored().map((it) => it.uuid)).toEqual([uuid]);
    expect(taskTurns.taken).toEqual(['tasks']);
  });

  it('polis молчит — окна нет: его откроет задание', async () => {
    polis.silence();

    expectErr(await makeEr().handle(completed()), 'SERVICE_UNAVAILABLE');

    expect(stored()).toEqual([]);
    expect(ctx.published).toEqual([]);
  });

  it('polis взял дело ментора, а дело студента нет — окно есть, в журнале ошибка', async () => {
    const { SERVER_INTERNAL } = CoreErrors;
    polis.refuse(SERVER_INTERNAL.make(), 'peer-review.subjectReviews');

    expectOk(await makeEr().handle(completed()));

    expect(stored()).toHaveLength(1);
    expect(polis.opened()).toMatchObject([{ personIds: [MENTOR] }]);
    expect(ctx.logs).toMatchObject([
      { level: 'error', meta: { code: SERVER_INTERNAL.code } },
    ]);
  });

  it('поток уже завершён — окна не будет: Ok, в журнале предупреждение', async () => {
    polis.refuse(PolisErrors.CLOSED.make());

    expectOk(await makeEr().handle(completed()));

    expect(stored()).toEqual([]);
    expect(ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        message: 'Поток уже завершён — окно отзывов не открыть',
      }),
    );
  });
});
