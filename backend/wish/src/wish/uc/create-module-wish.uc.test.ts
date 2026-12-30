import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetModuleEnrollmentUcDef,
  type ModuleEnrollment,
} from '@o-scl/domain/course/contract';
import {
  CreateModuleWishUcDef,
  WishModuleDef,
  type WishState,
  type WishStatus,
} from '@o-scl/domain/wish';
import { CoreErrors, type Identified, ok, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  type StubCall,
  StubFacade,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { CreateModuleWishUc } from './create-module-wish.uc';

// Фасад курсов — `StubFacade` по Def из домена (ARC-06). Перевод «нет места
// в программе» в `enrollable: false` проверяет `backend/course`.

const moduleId = '33333333-3333-4333-8333-333333333333';

const ACTOR_ID = crypto.randomUUID();
const ACTOR: Identified = { uuid: ACTOR_ID };
const asActor = new UserCaller<Identified>(ACTOR);

let wishes: WishRepoFake;
let course: StubFacade<typeof CourseModuleDef>;

/** Ответ модуля курсов на запрос о записи на модуль. */
const enrollment = (answer: ModuleEnrollment) =>
  course.answer(GetModuleEnrollmentUcDef, () => ok(answer));

beforeEach(() => {
  wishes = new WishRepoFake();
  wishes.findAllByUserAndTarget = async () => [];
  course = new StubFacade(CourseModuleDef);
  enrollment({ enrollable: true });
});

const received = (facade: { readonly received: readonly StubCall[] }) =>
  facade.received.map(({ caller, input }) => ({
    from: caller.from.name,
    person: caller.person(),
    input,
  }));

function makeUc() {
  const { app } = testAppContext();
  const facades = new ModuleFacades([course]);
  return new CreateModuleWishUc(
    wishDeps({ app, facades, wishes }),
    WishModuleDef,
  );
}

/** Уже записанное желание актора на модуль; выборка по цели отдаёт его. */
function seed(status: WishStatus): void {
  const at = Date.UTC(2026, 0, 1, 10);
  const state: WishState = {
    uuid: crypto.randomUUID(),
    userId: ACTOR_ID,
    target: { kind: 'module', moduleId },
    status,
    createdAt: at,
    updatedAt: at,
    version: 0,
  };
  wishes.seed(state);
  wishes.findAllByUserAndTarget = async () => [
    wishes.restoredOrThrow(state.uuid),
  ];
}

/** Желания актора на модуль — то, что реально записано. */
async function stored() {
  const found = await wishes.findByUser(ACTOR_ID);
  return found
    .map((wish) => wish.snapshot())
    .filter(
      (s) => s.target.kind === 'module' && s.target.moduleId === moduleId,
    );
}

describe('CreateModuleWishUc', () => {
  it('создаёт expressed-желание на модуль без анкеты', async () => {
    const res = await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    expect(expectOk(res)).toEqual({});
    const saved = await stored();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      userId: ACTOR_ID,
      target: { kind: 'module', moduleId },
      status: 'expressed',
    });
  });

  it('модуль недоступен → WISH_MODULE_NOT_FOUND, ничего не записано', async () => {
    enrollment({ enrollable: false });

    const res = await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    const error = expectErr(res, 'WISH_MODULE_NOT_FOUND');
    expect(error.payload).toEqual({ moduleId });
    expect(await stored()).toEqual([]);
  });

  // Статус — значение, которое правило `unique` переносит в payload.
  it('WISH_ALREADY_EXISTS при активном желании — со статусом существующего', async () => {
    seed('confirmed');

    const res = await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    const error = expectErr(res, 'WISH_ALREADY_EXISTS');
    expect(error.payload).toEqual({
      userId: ACTOR_ID,
      moduleId,
      status: 'confirmed',
    });
    expect(await stored()).toHaveLength(1);
  });

  it('порядок правил: при недоступном модуле и дубле — WISH_MODULE_NOT_FOUND', async () => {
    seed('expressed');
    enrollment({ enrollable: false });

    const res = await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    expectErr(res, 'WISH_MODULE_NOT_FOUND');
  });

  it('модуль спрашивается через фасад от имени UC и вызывающего', async () => {
    await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    expect(received(course)).toEqual([
      {
        from: CreateModuleWishUcDef.name,
        person: asActor,
        input: { moduleId },
      },
    ]);
  });

  it('сбой фасада курсов — ошибка как есть, ничего не записано', async () => {
    course.answer(GetModuleEnrollmentUcDef, () =>
      CoreErrors.SERVER_INTERNAL.err(),
    );

    const res = await makeUc().handle({ moduleId }, asActor, TEST_TRACE);

    expectErr(res, 'SERVER_INTERNAL');
    expect(await stored()).toEqual([]);
  });
});
