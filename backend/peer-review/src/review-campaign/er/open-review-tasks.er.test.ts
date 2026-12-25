import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
  ReviewCampaignEvents,
} from '@o-scl/domain/peer-review';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
} from 'dmg-core/testing';
import { ReviewRepoFake } from '../../review/review.repo.fake';
import { IDS } from '../review-campaign.fixture';
import { ReviewCampaignRepoFake } from '../review-campaign.repo.fake';
import { OpenReviewTasksEr } from './open-review-tasks.er';

// Т3 Ф6 П-6: окно отзывов открыто → две задачи громко: «Отзыв о подопечном»
// ментору и «Отзывы после потока» субъекту. Конверт — `ReviewCampaignTasks`.

const CAMPAIGN = '3aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const er = () =>
  new OpenReviewTasksEr(
    {
      app: testAppContext().app,
      facades: new ModuleFacades([tasks]),
      campaigns: new ReviewCampaignRepoFake(),
      reviews: new ReviewRepoFake(),
    },
    PeerReviewModuleDef,
  );

/** Конец окна из события: срок обеих задач. */
const EXPIRES_AT = TEST_NOW + 7 * 24 * 60 * 60 * 1000;

const opened = (): EnvelopeOf<typeof ReviewCampaignEvents.created> => ({
  ...ReviewCampaignEvents.created.make({
    campaignId: CAMPAIGN,
    context: 'stream_fate',
    scopeId: IDS.scope,
    subjectId: IDS.alice,
    mentorId: IDS.mentor,
    subjectOutcome: 'completed_passed',
    expiresAt: EXPIRES_AT,
  }),
  eventId: crypto.randomUUID(),
  occurredAt: TEST_NOW,
  aggregateId: CAMPAIGN,
  cause: { kind: 'request', requestId: 'r-1' },
  correlationId: 'c-1',
});

const refs = {
  campaignId: CAMPAIGN,
  streamId: IDS.scope,
  subjectId: IDS.alice,
};

describe('OpenReviewTasksEr', () => {
  it('created → openTasks дважды от системы, громко: ментору и субъекту, срок — конец окна', async () => {
    expectOk(await er().handle(opened()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: PEER_REVIEW_TASK_KINDS.mentorReview,
          key: CAMPAIGN,
          refs,
          executorIds: [IDS.mentor],
          expiresAt: EXPIRES_AT,
        },
      ],
      [
        'openTasks',
        {
          kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
          key: CAMPAIGN,
          refs,
          executorIds: [IDS.alice],
          expiresAt: EXPIRES_AT,
        },
      ],
    ]);
    expect(tasks.received.map(({ caller }) => caller.kind)).toEqual([
      'system',
      'system',
    ]);
    for (const { input } of tasks.received) {
      expect(input).not.toHaveProperty('quiet');
    }
  });

  it('отказ первого openTasks → ошибка реакции, второго вызова нет', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(opened()), 'SERVER_INTERNAL');
    expect(tasks.received).toHaveLength(1);
  });
});
