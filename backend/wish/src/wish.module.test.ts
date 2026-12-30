import { describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetCourseEnrollmentUcDef,
} from '@o-scl/domain/course/contract';
import {
  QuestionnaireEvents,
  QuestionnaireModuleDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { CreateCourseWishUcDef, type WishState } from '@o-scl/domain/wish';
import { type Identified, ok, UserCaller } from 'dmg-core';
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
import { wishDeps } from './wish.fixture';
import { createWishModule } from './wish.module';

// Smoke модуля (D-127): модуль собран на настоящем json-репозитории во
// временном каталоге и пишет на диск — одна команда через `dispatch`, одна
// доставка события через `subscribe`. Job у модуля нет, `runJob` не
// проверяется. Сценарии UC и ER — в их тестах. Фасады курсов и анкет —
// `StubFacade` по Def (ARC-06): за ними чужие модули.

const ACTOR: Identified = { uuid: crypto.randomUUID() };
const COURSE = crypto.randomUUID();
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
  const questionnaire = new StubFacade(QuestionnaireModuleDef).answer(
    StartQuestionnaireUcDef,
    () => ok({ questionnaireId: crypto.randomUUID() }),
  );
  const module = createWishModule(
    wishDeps({
      app: { ...app, bus },
      facades: new ModuleFacades([course, questionnaire]),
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

  it('subscribe: questionnaire.completed на шине — желание на диске подтверждено', async () => {
    const pending: WishState = {
      uuid: crypto.randomUUID(),
      userId: ACTOR.uuid,
      target: { kind: 'course', courseId: COURSE },
      status: 'pending',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    };
    await Bun.write(wishesFile(), JSON.stringify([pending]));
    const { module, bus } = makeModule();
    const off = module.subscribe();

    const questionnaireId = crypto.randomUUID();
    bus.publish({
      ...QuestionnaireEvents.completed.make({
        questionnaireId,
        respondentId: ACTOR.uuid,
        kind: 'standard',
        ownerInfo: { courseId: COURSE },
      }),
      eventId: crypto.randomUUID(),
      occurredAt: T0 + 1000,
      aggregateId: questionnaireId,
      cause: { kind: 'request', requestId: 'r-1' },
      correlationId: 'c-1',
    });
    await bus.delivered();
    off();

    expect((await fromDisk()).map((w) => w.status)).toEqual(['confirmed']);
  });
});
