import { describe, expect, it } from 'bun:test';
import { CreateReviewUcDef } from '@o-scl/domain/peer-review';
import {
  OpenRoundUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { type Identified, ok, UserCaller } from 'dmg-core';
import {
  AwaitingBus,
  expectOk,
  StubFacade,
  testAppContext,
  testTrace,
  useTempDir,
} from 'dmg-core/testing';
import { ReviewCampaignJsonRepo, ReviewJsonRepo } from './infra';
import { reviewDeps } from './peer-review.fixture';
import { createPeerReviewModule } from './peer-review.module';
import { CAMPAIGN_ID, TEXT } from './review/review.fixture';
import { campaign, IDS, T0 } from './review-campaign/review-campaign.fixture';
import { delivered } from './round-mark/round-mark.fixture';

// Smoke модуля (D-127): модуль собран на настоящих json-репозиториях во
// временном каталоге и пишет на диск — одна команда через `dispatch`, одна
// доставка события через `subscribe`. Сценарии
// UC, ER и Job — в их тестах.

const dir = useTempDir('peer-review-module-');

/** Файлы репозиториев — как в живом корне данных: по файлу на агрегат. */
const file = (name: string) => dir().file(`${name}.json`);

const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeModule(at = T0) {
  const bus = new AwaitingBus();
  const { app } = testAppContext({ at });
  const streams = new StubFacade(StreamModuleDef).answer(
    GetStreamMembersUcDef,
    () =>
      ok(
        streamMembersOf({
          mentorId: IDS.mentor,
          students: [
            {
              studentId: STUDENT,
              userId: IDS.alice,
              status: 'advanced',
              neverStarted: false,
              inProgress: false,
            },
          ],
        }),
      ),
  );
  const polis = new StubFacade(QuestionnairesModuleDef).answer(
    OpenRoundUcDef,
    () => ok({ opened: true }),
  );
  const module = createPeerReviewModule(
    reviewDeps({
      app: { ...app, bus },
      facades: [streams, polis],
      campaigns: new ReviewCampaignJsonRepo(file('campaigns')),
      reviews: new ReviewJsonRepo(file('reviews')),
    }),
  );
  return { module, bus, polis };
}

describe('createPeerReviewModule', () => {
  it('dispatch: createReview автором окна пишет отзыв на диск', async () => {
    await Bun.write(
      file('campaigns'),
      JSON.stringify([campaign({ uuid: CAMPAIGN_ID })]),
    );
    const { module } = makeModule();

    const saved = expectOk(
      await module.dispatch(
        CreateReviewUcDef.command({
          campaignId: CAMPAIGN_ID,
          recipientId: IDS.mentor,
          text: TEXT,
        }),
        new UserCaller<Identified>({ uuid: IDS.alice }),
        testTrace(),
      ),
    );

    // Отзыв — новым экземпляром репозитория, а не тем, что у модуля.
    const onDisk = await new ReviewJsonRepo(file('reviews')).findByPair(
      CAMPAIGN_ID,
      IDS.alice,
      IDS.mentor,
    );
    expect(onDisk?.uuid).toBe(saved.reviewId);
    expect(onDisk?.text).toBe(TEXT);
  });

  it('subscribe: student.completed на шине — круг открыт в polis', async () => {
    const { module, bus, polis } = makeModule();
    const off = module.subscribe();

    bus.publish(
      delivered(
        StudentEvents.completed.make({
          studentId: STUDENT,
          userId: IDS.alice,
          streamId: IDS.scope,
          moduleId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          outcome: 'advanced',
        }),
      ),
    );
    await bus.delivered();
    off();

    expect(polis.received).toMatchObject([
      { input: { refs: { streamId: IDS.scope, subjectId: IDS.alice } } },
    ]);
  });
});
