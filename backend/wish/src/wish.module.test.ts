import { describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetCourseEnrollmentUcDef,
} from '@o-scl/domain/course/contract';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  GetRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import { CreateCourseWishUcDef, type WishState } from '@o-scl/domain/wish';
import { ok, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  AwaitingBus,
  expectOk,
  StubFacade,
  TEST_TRACE,
  testAppContext,
  useTempDir,
} from 'dmg-core/testing';
import { WishJsonRepo } from './infra';
import { COURSE, PERSON, ROUND, round } from './wish/course-anketa.fixture';
import { SCHOOL, wishDeps } from './wish.fixture';
import { createWishModule } from './wish.module';

// Smoke модуля (D-127): модуль собран на настоящем json-репозитории во
// временном каталоге и пишет на диск — одна команда через `dispatch`, одна
// доставка события через `subscribe`. Сценарии UC, ER и заданий — в их тестах.
// Фасады курсов и анкет — `StubFacade` по Def (ARC-06): за ними чужие модули.

const ACTOR = openSchoolSubject({ uuid: PERSON });
const T0 = Date.UTC(2026, 0, 1, 10);

const dir = useTempDir('wish-module-');
const wishesFile = () => dir().file('wishes.json');

function makeModule() {
  const bus = new AwaitingBus();
  const { app } = testAppContext({ at: T0 });
  const course = new StubFacade(CourseModuleDef).answer(
    GetCourseEnrollmentUcDef,
    () =>
      ok({
        enrollable: true,
        startModuleId: '11111111-1111-4111-8111-111111111111',
      }),
  );
  const polis = new StubFacade(QuestionnairesModuleDef).answer(
    GetRoundUcDef,
    () => ok(round({ by: 'all', at: T0 })),
  );
  const module = createWishModule(
    wishDeps({
      app: { ...app, bus },
      facades: new ModuleFacades([course, polis]),
      wishes: new WishJsonRepo(wishesFile()),
    }),
  );
  return { module, bus };
}

/** Желания пользователя с диска — новым экземпляром репозитория, а не тем, что у модуля. */
const fromDisk = async () =>
  (await new WishJsonRepo(wishesFile()).findByUser(ACTOR.uuid)).map((wish) =>
    wish.snapshot(),
  );

describe('createWishModule', () => {
  it('dispatch: createCourseWish пишет желание на диск', async () => {
    const { module } = makeModule();

    const res = await module.dispatch(
      CreateCourseWishUcDef.command({ courseId: COURSE }),
      new UserCaller(ACTOR),
      TEST_TRACE,
    );

    expect(expectOk(res)).toEqual({ outcome: 'instant' });
    expect((await fromDisk()).map((w) => w.target)).toEqual([
      { kind: 'course', courseId: COURSE },
    ]);
  });

  it('subscribe: весть «круг закрыт» на шине — желание на диске подтверждено', async () => {
    const pending: WishState = {
      uuid: crypto.randomUUID(),
      userId: ACTOR.uuid,
      target: { kind: 'course', courseId: COURSE },
      status: 'pending',
      ...{ roundId: ROUND, createdAt: T0, updatedAt: T0, version: 0 },
    };
    await Bun.write(wishesFile(), JSON.stringify([pending]));
    const { module, bus } = makeModule();
    const off = module.subscribe();

    bus.publish({
      ...RoundNoticeEvents.closed.make({
        ...{ app: 'open-school', roundId: ROUND, polisId: SCHOOL },
      }),
      eventId: crypto.randomUUID(),
      occurredAt: T0 + 1000,
      aggregateId: ROUND,
      cause: { kind: 'request', requestId: 'r-1' },
      correlationId: 'c-1',
    });
    await bus.delivered();
    off();

    expect((await fromDisk()).map((w) => w.status)).toEqual(['confirmed']);
  });
});
