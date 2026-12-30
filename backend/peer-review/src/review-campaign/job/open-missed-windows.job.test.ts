import { beforeEach, describe, expect, it } from 'bun:test';
import {
  OpenMissedWindowsJobDef,
  PeerReviewModuleDef,
  ReviewCampaignEvents,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
  StreamModuleDef,
  StudentEvents,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import {
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
  useTempDir,
} from 'dmg-core/testing';
import { ReviewCampaignJsonRepo } from '../../infra/review-campaign.json-repo';
import { polisOf, reviewDeps } from '../../peer-review.fixture';
import type { PeerReviewDeps } from '../../peer-review.module';
import { CreateStudentCampaignEr } from '../er/create-student-campaign.er';
import { campaign, DAY, IDS, T0 } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { OpenMissedWindowsJob } from './open-missed-windows.job';
import { SyncReviewTasksJob } from './sync-review-tasks.job';

// Окна, которых реакция не открыла. Кто закончил после границы, решает поток
// (`listStudyEndings`), какие окна пропущены — `MissedWindowsDqs`, что в окне —
// тесты реакции: открывает тот же `FateWindow`.

const AT = T0 + 2 * DAY;
const { alice, bob, carol, mentor, scope } = IDS;

const ref = (userId: string) => ({
  studentId: testUuid(`запись ${userId}`),
  userId,
  streamId: scope,
});
const done = (userId: string): StudyEnding => ({
  kind: 'completed',
  ...ref(userId),
  outcome: 'advanced',
});
const left = (userId: string): StudyEnding => ({
  kind: 'abandoned',
  ...ref(userId),
  who: 'platform',
});
const member = (
  userId: string,
  status: 'advanced' | 'abandoned' | 'active',
) => ({
  studentId: ref(userId).studentId,
  userId,
  status,
  neverStarted: false,
  inProgress: status === 'active',
});
const SILENT = () => CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });

let campaigns: ReviewCampaignRepoFake;
let streams: StubFacade<typeof StreamModuleDef>;
let ctx: ReturnType<typeof testAppContext>;
let endings: StudyEnding[];
let students: ReturnType<typeof member>[];
let job: OpenMissedWindowsJob;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

const deps = (over: Partial<PeerReviewDeps> = {}) =>
  reviewDeps({
    ...{ app: ctx.app, campaigns, polis, taskTurns },
    ...over,
    facades: [streams],
  });
/** Поток отвечает. */
const answering = () => {
  streams
    .answer(ListStudyEndingsUcDef, () => ok(endings))
    .answer(GetStreamMembersUcDef, () =>
      ok(streamMembersOf({ mentorId: mentor, students })),
    );
};
const run = async (it = job) =>
  expectOk(await it.handle(Trace.forJob(OpenMissedWindowsJobDef)));
const opened = () =>
  ctx.published
    .filter(({ name }) => name === ReviewCampaignEvents.created.name)
    .map(({ payload }) => payload);
const asked = () => streams.received.map(({ def }) => def.name);

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  streams = new StubFacade(StreamModuleDef);
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
  ctx = testAppContext({ at: AT });
  endings = [done(alice), left(bob)];
  students = [
    member(alice, 'advanced'),
    member(bob, 'abandoned'),
    member(carol, 'active'),
  ];
  answering();
  job = new OpenMissedWindowsJob(deps(), PeerReviewModuleDef);
});

describe('OpenMissedWindowsJob', () => {
  it('окон нет — открыты те же, что у реакции, с событием; срок — от открытия', async () => {
    expect(await run()).toEqual({ processed: 2, failed: 0 });

    const windows = [...campaigns.saved];
    expect(windows).toMatchObject([
      {
        scopeId: scope,
        subjectId: alice,
        createdAt: AT,
        expiresAt: AT + 3 * DAY,
        participants: [carol],
        payload: { subjectOutcome: 'completed_passed', mentorId: mentor },
      },
      {
        subjectId: bob,
        participants: [],
        payload: { subjectOutcome: 'dropped', leftBy: 'stopped' },
      },
    ]);
    expect(opened()).toMatchObject([
      { campaignId: windows[0]?.uuid },
      { campaignId: windows[1]?.uuid },
    ]);
  });

  it('у каждого окна — два дела в polis; очередь — на одно окно, а не на прогон', async () => {
    await run();

    expect(polis.opened()).toHaveLength(4);
    expect(polis.opened()).toContainEqual(
      expect.objectContaining({
        ...{ kind: 'peer-review.subjectReviews', personIds: [alice] },
        ...{ polisId: polisOf(scope), since: AT },
      }),
    );
    expect(taskTurns.taken).toEqual(['tasks', 'tasks']);
  });

  it('поток уже завершён — окна нет, прогон без сбоя', async () => {
    polis.refuse(PolisErrors.CLOSED.make());

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(campaigns.saved).toHaveLength(0);
    expect(ctx.logs).toEqual([]);
  });

  it('спрашивает закончивших не раньше, чем за срок окна', async () => {
    await run();

    expect(streams.received[0]).toMatchObject({
      def: ListStudyEndingsUcDef,
      input: { since: AT - 3 * DAY },
    });
  });

  it('второй прогон ничего не делает: составов не спрашивает и не пишет', async () => {
    await run();
    const before = [campaigns.saved.length, opened().length];
    const calls = asked().length;

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect([campaigns.saved.length, opened().length]).toEqual(before);
    expect(asked().slice(calls)).toEqual([ListStudyEndingsUcDef.name]);
  });

  it('окно «ушёл» закрыто возвращением — после нового ухода снова не открыто', async () => {
    endings = [left(bob)];
    campaigns.seed(
      campaign({
        subjectId: bob,
        createdAt: T0,
        expiresAt: T0 + DAY,
        participants: [],
        payload: { subjectOutcome: 'dropped', mentorId: mentor },
      }),
    );

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(campaigns.saved).toHaveLength(0);
  });

  it('вернулся между чтениями — окна «ушёл» нет', async () => {
    endings = [left(bob)];
    students = [member(bob, 'active')];

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(campaigns.saved).toHaveLength(0);
  });

  it('реакция и задание сразу — окно и событие одни', async () => {
    const repo = new ReviewCampaignJsonRepo(dir().file('campaigns.json'));
    endings = [done(alice)];
    // Без очереди: вторую запись отвергает и само хранилище
    const free: TaskTurns = { run: (_, task) => task() };
    const given = deps({ campaigns: repo, taskTurns: free });
    const er = new CreateStudentCampaignEr(given, PeerReviewModuleDef);
    const both = new OpenMissedWindowsJob(given, PeerReviewModuleDef);

    await Promise.all([
      er.handle({
        ...StudentEvents.completed.make({
          ...ref(alice),
          outcome: 'advanced',
          moduleId: testUuid('модуль'),
        }),
        eventId: testUuid('событие'),
        occurredAt: AT,
        aggregateId: ref(alice).studentId,
        cause: { kind: 'request', requestId: 'r-1' },
        correlationId: 'c-1',
      }),
      both.handle(Trace.forJob(OpenMissedWindowsJobDef)),
    ]);

    expect(await repo.findExpiringAfter(0)).toHaveLength(1);
    expect(opened()).toHaveLength(1);
    expect(await run(both)).toEqual({ processed: 0, failed: 0 });
  });
});

const dir = useTempDir('missed-windows-');

describe('OpenMissedWindowsJob: polis молчит', () => {
  const said = () => ctx.logs.map(({ level }) => level);

  it('с начала прогона — конец без сбоя, строка одна за всё молчание', async () => {
    streams.answer(ListStudyEndingsUcDef, SILENT);
    for (let i = 0; i < 3; i++) {
      expect(await run()).toEqual({ processed: 0, failed: 0 });
    }
    expect(said()).toEqual(['warn']);

    answering();
    expect(await run()).toEqual({ processed: 2, failed: 0 });
    streams.answer(ListStudyEndingsUcDef, SILENT);
    await run();

    expect(said()).toEqual(['warn', 'warn']);
  });

  it('посреди прогона — остальных не спрашивает, следующий прогон откроет', async () => {
    streams.answer(GetStreamMembersUcDef, SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(asked()).toEqual([
      ListStudyEndingsUcDef.name,
      GetStreamMembersUcDef.name,
    ]);
    expect(said()).toEqual(['warn']);
    answering();
    expect(await run()).toEqual({ processed: 2, failed: 0 });
  });

  it('на деле об отзыве — окна нет, следующий прогон откроет', async () => {
    polis.silence();

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(campaigns.saved).toHaveLength(0);
    expect(said()).toEqual(['warn']);
    polis.recover();
    expect(await run()).toEqual({ processed: 2, failed: 0 });
  });

  it('другой отказ чтения — сбой прогона, а не молчание', async () => {
    streams.answer(ListStudyEndingsUcDef, () =>
      CoreErrors.SERVER_INTERNAL.err(),
    );

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(said()).toEqual([]);
  });

  it('другой отказ состава — сбой одного окна, второе открыто', async () => {
    let calls = 0;
    streams.answer(GetStreamMembersUcDef, () =>
      calls++ === 0
        ? CoreErrors.SERVER_INTERNAL.err()
        : ok(streamMembersOf({ mentorId: mentor, students })),
    );

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(opened()).toHaveLength(1);
  });

  it('потока нет — предупреждение одно на окно, сколько бы ни было прогонов', async () => {
    streams.answer(GetStreamMembersUcDef, () => ok(undefined));

    for (let i = 0; i < 2; i++) {
      expect(await run()).toEqual({ processed: 0, failed: 0 });
    }

    expect(ctx.logs).toMatchObject([
      { level: 'warn', meta: { subjectId: alice } },
      { level: 'warn', meta: { subjectId: bob } },
    ]);
  });
});

// Дела у окна два. polis взял первое и отказал во втором — окно всё равно есть:
// без окна сверка закрывала бы первое дело, а этот прогон заводил бы его снова.
describe('OpenMissedWindowsJob: polis взял одно дело из двух', () => {
  const HOUR = 60 * 60 * 1000;
  const subjectReviews = 'peer-review.subjectReviews';
  const SILENCE = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

  /** Сутки: каждый час — оба задания модуля. */
  const day = async () => {
    for (let hour = 0; hour < 24; hour++) {
      ctx = testAppContext({ at: AT + hour * HOUR });
      const hourly = deps();
      await run(new OpenMissedWindowsJob(hourly, PeerReviewModuleDef));
      const sync = new SyncReviewTasksJob(hourly, PeerReviewModuleDef);
      await sync.handle(Trace.forJob(SyncReviewTasksJobDef));
    }
  };

  it.each([
    ['отказал', CoreErrors.SERVER_INTERNAL.make(), 'error'],
    ['промолчал', SILENCE, 'warn'],
    ['закрыт', PolisErrors.CLOSED.make(), 'error'],
  ])('на втором %s — окно есть, в журнале строка', async (_, error, level) => {
    endings = [done(alice)];
    polis.refuse(error, subjectReviews);

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(campaigns.saved).toHaveLength(1);
    expect(ctx.logs).toMatchObject([
      {
        level,
        message: 'Окно открыто, а одно дело polis не взял — добавит сверка',
        meta: { kind: subjectReviews, code: error.code },
      },
    ]);
  });

  it('отказывает сутки — окно и дело одни; починили — второе дело с мига окна', async () => {
    endings = [done(alice)];
    polis.refuse(CoreErrors.SERVER_INTERNAL.make(), subjectReviews);

    await day();

    expect(campaigns.saved).toHaveLength(1);
    expect(polis.tasks).toMatchObject([
      { kind: 'peer-review.mentorReview', personIds: [mentor], since: AT },
    ]);
    expect(polis.opened()).toHaveLength(1);

    polis.recover();
    await day();

    expect(polis.opened()).toMatchObject([
      { kind: 'peer-review.mentorReview', since: AT },
      { kind: subjectReviews, personIds: [alice], since: AT },
    ]);
    expect(polis.tasks).toHaveLength(2);
  });
});
