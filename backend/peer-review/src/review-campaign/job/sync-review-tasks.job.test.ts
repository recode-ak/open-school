import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
  type ReviewCampaignState,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, type InputOf, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testAppContext } from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS, T0 } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { SyncReviewTasksJob } from './sync-review-tasks.job';

// Т3 Ф6 П-8: сверка задач окон отзывов — живые окна сверяет `syncTasks` по
// виду: ментору — пока не написал, субъекту — пока не написал всем; момент —
// открытие окна, срок — конец окна. Задачи истёкших окон закрывает «истекло»
// задание сводки модуля задач (п2 Ф1), не сверка. Конверты —
// `ReviewCampaignTasks`.

const AT = T0 + 3 * DAY;
const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let tasks: StubFacade<typeof TaskModuleDef>;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  tasks = new StubFacade(TaskModuleDef).answer(SyncTasksUcDef, () =>
    ok({ opened: 0, closed: 0 }),
  );
  ctx = testAppContext({ at: AT });
});

const run = async () =>
  expectOk(
    await new SyncReviewTasksJob(
      {
        app: ctx.app,
        facades: new ModuleFacades([tasks]),
        campaigns,
        reviews,
      },
      PeerReviewModuleDef,
    ).handle(Trace.forJob(SyncReviewTasksJobDef)),
  );

const calls = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);
/** Вход `syncTasks` вида. */
const syncOf = (kind: string) =>
  tasks.received
    // `received` не типизирован по Def: отбор — по самому Def
    .filter((call) => call.def === SyncTasksUcDef)
    .map(({ input }) => input as InputOf<typeof SyncTasksUcDef>)
    .find((input) => input.kind === kind);

/** Живое окно alice: адресаты субъекта — bob и ментор (2). */
const live = campaign({ createdAt: T0, participants: [IDS.bob] });
const refsOf = (c: ReviewCampaignState) => ({
  campaignId: c.uuid,
  streamId: c.scopeId,
  subjectId: c.subjectId,
});
/** Окно, закрывшееся `daysAgo` суток назад от «сейчас» (`AT`). */
const expired = (daysAgo: number, over: Partial<ReviewCampaignState> = {}) =>
  campaign({
    createdAt: AT - (daysAgo + 7) * DAY,
    scopeId: IDS.scope2,
    ...over,
    expiresAt: AT - daysAgo * DAY,
  });

describe('SyncReviewTasksJob — живые окна', () => {
  it('ментор не писал, субъект 1 из 2 — обе задачи, since — открытие окна', async () => {
    campaigns.seed(live);
    reviews.seed(
      ...factReviews(
        [{ authorId: IDS.alice, recipientId: IDS.bob }],
        live.uuid,
      ),
    );

    await run();

    expect(syncOf(mentorReview)).toEqual({
      kind: mentorReview,
      items: [
        {
          key: live.uuid,
          refs: refsOf(live),
          executorIds: [IDS.mentor],
          since: T0,
          expiresAt: live.expiresAt,
        },
      ],
    });
    expect(syncOf(subjectReviews)).toEqual({
      kind: subjectReviews,
      items: [
        {
          key: live.uuid,
          refs: refsOf(live),
          executorIds: [IDS.alice],
          since: T0,
          expiresAt: live.expiresAt,
        },
      ],
    });
    expect(tasks.received.every(({ caller }) => caller.kind === 'system')).toBe(
      true,
    );
  });

  it('ментор написал — задачи ментора нет; субъект написал всем — задачи субъекта нет', async () => {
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

    await run();

    expect(syncOf(mentorReview)).toEqual({ kind: mentorReview, items: [] });
    expect(syncOf(subjectReviews)).toEqual({ kind: subjectReviews, items: [] });
  });

  it('окон нет — syncTasks каждого вида с пустым списком', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 2, failed: 0 });
    expect(calls()).toEqual([
      ['syncTasks', { kind: mentorReview, items: [] }],
      ['syncTasks', { kind: subjectReviews, items: [] }],
    ]);
  });
});

describe('SyncReviewTasksJob — истёкшие окна', () => {
  it('окно истекло — в сверку живых не входит, закрытия от сверки нет', async () => {
    campaigns.seed(expired(2));

    expect(await run()).toEqual({ processed: 2, failed: 0 });
    expect(calls()).toEqual([
      ['syncTasks', { kind: mentorReview, items: [] }],
      ['syncTasks', { kind: subjectReviews, items: [] }],
    ]);
  });

  it('отказ одного шага не останавливает остальные — сбой в отчёте и лог', async () => {
    campaigns.seed(live);
    tasks.answer(SyncTasksUcDef, ({ kind }) =>
      kind === mentorReview
        ? CoreErrors.SERVER_INTERNAL.err()
        : ok({ opened: 0, closed: 0 }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 1 });
    expect(syncOf(subjectReviews)?.items).toHaveLength(1);
    expect(ctx.logs.some((l) => l.level === 'error')).toBe(true);
  });
});

describe('SyncReviewTasksJob — лог сверки', () => {
  it.each([
    {
      case: 'что-то изменила — строка info с числами и видом',
      opened: 1,
      closed: 2,
      logged: 1,
    },
    { case: 'без перемен — лога нет', opened: 0, closed: 0, logged: 0 },
  ])('сверка $case', async ({ opened, closed, logged }) => {
    tasks.answer(SyncTasksUcDef, ({ kind }) =>
      ok(kind === mentorReview ? { opened, closed } : { opened: 0, closed: 0 }),
    );

    await run();

    const infos = ctx.logs.filter(
      (l) => l.level === 'info' && l.source === 'syncReviewTasks',
    );
    expect(infos).toEqual(
      Array.from({ length: logged }, () =>
        expect.objectContaining({
          message: `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          meta: { kind: mentorReview },
        }),
      ),
    );
  });
});
