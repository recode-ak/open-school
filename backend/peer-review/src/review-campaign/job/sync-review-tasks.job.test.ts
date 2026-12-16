import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
  type ReviewCampaignState,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import {
  CloseTasksUcDef,
  SyncTasksUcDef,
  TaskModuleDef,
} from '@o-scl/domain/task/contract';
import { CoreErrors, type InputOf, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testAppContext } from 'dmg-core/testing';
import { factReviews } from '../../review/review.fixture';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { campaign, DAY, IDS, T0 } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { SyncReviewTasksJob } from './sync-review-tasks.job';

// Т3 Ф6 П-8: сверка дел окон отзывов — окна, истёкшие за 7 суток, закрывает
// исходом «истекло» (`closeTasks` обоих видов), живые сверяет `syncTasks` по
// виду: ментору — пока не написал, субъекту — пока не написал всем; момент —
// открытие окна. Конверты — `ReviewCampaignTasks`.

const AT = T0 + 3 * DAY;
const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

let campaigns: ReviewCampaignRepoFake;
let reviews: ReviewRepoFake;
let tasks: StubFacade<typeof TaskModuleDef>;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  campaigns = new ReviewCampaignRepoFake();
  reviews = new ReviewRepoFake();
  tasks = new StubFacade(TaskModuleDef)
    .answer(SyncTasksUcDef, () => ok({ opened: 0, closed: 0 }))
    .answer(CloseTasksUcDef, () => ok({}));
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
/** Входы вызовов одного Def по порядку. */
const inputsOf = <D extends typeof SyncTasksUcDef | typeof CloseTasksUcDef>(
  def: D,
) =>
  tasks.received
    // `received` не типизирован по Def: отбор — по самому Def
    .filter((call) => call.def === def)
    .map(({ input }) => input as InputOf<D>);
const syncOf = (kind: string) =>
  inputsOf(SyncTasksUcDef).find((input) => input.kind === kind);
const closesOf = (key: string) =>
  inputsOf(CloseTasksUcDef).filter((input) => input.key === key);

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
  it('ментор не писал, субъект 1 из 2 — оба дела, since — открытие окна', async () => {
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
        },
      ],
    });
    expect(tasks.received.every(({ caller }) => caller.kind === 'system')).toBe(
      true,
    );
  });

  it('ментор написал — дела ментора нет; субъект написал всем — дела субъекта нет', async () => {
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

  it('окон нет — syncTasks каждого вида с пустым списком, closeTasks нет', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 2, failed: 0 });
    expect(calls()).toEqual([
      ['syncTasks', { kind: mentorReview, items: [] }],
      ['syncTasks', { kind: subjectReviews, items: [] }],
    ]);
  });
});

describe('SyncReviewTasksJob — истёкшие окна', () => {
  it('истекло 2 дня назад — closeTasks обоих видов «истекло», в сверку живых не входит', async () => {
    const old = expired(2);
    campaigns.seed(old);

    await run();

    expect(closesOf(old.uuid)).toEqual([
      { kind: mentorReview, key: old.uuid, outcome: 'expired' },
      { kind: subjectReviews, key: old.uuid, outcome: 'expired' },
    ]);
    expect(syncOf(mentorReview)?.items).toEqual([]);
    expect(syncOf(subjectReviews)?.items).toEqual([]);
  });

  it('истекло 8 дней назад — вызова closeTasks нет', async () => {
    campaigns.seed(expired(8));

    await run();

    expect(inputsOf(CloseTasksUcDef)).toEqual([]);
  });

  it('окно, закрытое возвратом (expiresAt в прошлом, до 7 дней от создания) — «истекло»', async () => {
    const closedByReturn = campaign({
      createdAt: T0,
      expiresAt: T0 + DAY,
      participants: [],
      payload: { subjectOutcome: 'dropped', mentorId: IDS.mentor },
    });
    campaigns.seed(closedByReturn);

    await run();

    expect(closesOf(closedByReturn.uuid)).toEqual([
      { kind: mentorReview, key: closedByReturn.uuid, outcome: 'expired' },
      { kind: subjectReviews, key: closedByReturn.uuid, outcome: 'expired' },
    ]);
  });

  it('отказ одного шага не останавливает остальные — сбой в отчёте и лог', async () => {
    const old = expired(1);
    campaigns.seed(old, live);
    tasks.answer(CloseTasksUcDef, ({ kind }) =>
      kind === mentorReview ? CoreErrors.SERVER_INTERNAL.err() : ok({}),
    );

    const report = await run();

    expect(report).toEqual({ processed: 3, failed: 1 });
    expect(closesOf(old.uuid)).toHaveLength(2);
    expect(syncOf(mentorReview)?.items).toHaveLength(1);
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
