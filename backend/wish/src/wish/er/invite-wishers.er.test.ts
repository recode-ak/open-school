import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetCoursesStartingWithModuleUcDef,
  GetSameModulesUcDef,
} from '@o-scl/domain/course/contract';
import {
  GetStreamPresenceUcDef,
  StreamEvents,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import {
  WishEvents,
  WishModuleDef,
  type WishState,
  type WishStatus,
  type WishTargetVo,
} from '@o-scl/domain/wish';
import { CoreErrors, ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
} from 'dmg-core/testing';
import { wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { InviteWishersEr } from './invite-wishers.er';

// Фасады курсов, потоков и пользователей — `StubFacade` по Def из домена
// (ARC-06). «Стартовый ли модуль» и историческую идентичность решает модуль
// курсов — здесь его ответы.

const STREAM = '11111111-1111-4111-8111-111111111111';
const MODULE = '33333333-3333-4333-8333-333333333333';
const OTHER_MODULE = '99999999-9999-4999-8999-999999999999';
const USER = '22222222-2222-4222-8222-222222222222';
const OTHER_USER = '77777777-7777-4777-8777-777777777777';
const COURSE = '44444444-4444-4444-8444-444444444444';
const FORK = '55555555-5555-4555-8555-555555555555';
const CREATED = Date.UTC(2025, 7, 20, 10);
const TELEGRAM = 777;

let wishes: WishRepoFake;
let course: StubFacade<typeof CourseModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;
let users: StubFacade<typeof UserModuleDef>;
let ctx: ReturnType<typeof testAppContext>;

/** Ответы курсов: какие курсы начинаются с модуля; модули — по равенству id. */
function courseAnswers(startingCourseIds: string[]) {
  course
    .answer(GetCoursesStartingWithModuleUcDef, ({ courseIds }) =>
      ok({
        courseIds: courseIds.filter((id) => startingCourseIds.includes(id)),
      }),
    )
    .answer(GetSameModulesUcDef, ({ moduleId, moduleIds }) =>
      ok({ moduleIds: moduleIds.filter((id) => id === moduleId) }),
    );
}

/** Ответ потоков: поток есть/нет. */
const streamExists = (exists: boolean) =>
  streams.answer(GetStreamPresenceUcDef, () => ok({ exists }));

/** Ответ пользователей: известны только перечисленные, `unavailable` недоступны. */
const knownUsers = (userIds: string[], unavailable: string[] = []) =>
  users.answer(GetUsersByIdsUcDef, (input) =>
    ok({
      users: input.userIds
        .filter((id) => userIds.includes(id))
        .map((uuid) => ({
          uuid,
          name: 'Иван',
          telegramId: TELEGRAM,
          createdAt: CREATED,
        })),
      unavailable,
    }),
  );

beforeEach(() => {
  wishes = new WishRepoFake();
  course = new StubFacade(CourseModuleDef);
  streams = new StubFacade(StreamModuleDef);
  users = new StubFacade(UserModuleDef);
  courseAnswers([]);
  streamExists(true);
  knownUsers([USER]);
  ctx = testAppContext();
});

function makeEr() {
  const facades = new ModuleFacades([course, streams, users]);
  return new InviteWishersEr(
    wishDeps({ app: ctx.app, facades, wishes }),
    WishModuleDef,
  );
}

function created(moduleId = MODULE): EnvelopeOf<typeof StreamEvents.created> {
  const payload = { streamId: STREAM, moduleId };
  return {
    ...StreamEvents.created.make(payload),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STREAM,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  };
}

function wish(
  status: WishStatus,
  target: WishTargetVo,
  userId = USER,
): WishState {
  return {
    uuid: crypto.randomUUID(),
    userId,
    target,
    status,
    createdAt: CREATED,
    updatedAt: CREATED,
    version: 0,
  };
}
const courseWish = (status: WishStatus, courseId = COURSE, userId = USER) =>
  wish(status, { kind: 'course', courseId }, userId);
const moduleWish = (status: WishStatus, moduleId = MODULE, userId = USER) =>
  wish(status, { kind: 'module', moduleId }, userId);

/** Желания, как от прежних сессий, — запись в файл. */
function seed(...states: WishState[]): void {
  wishes.seed(...states);
}

/** Что спросили у других модулей: UC и вход, по порядку. */
const asked = () =>
  [course, streams, users].flatMap((f) =>
    f.received.map(({ def, input }) => ({ uc: def.name, input })),
  );

/** Запись о том, кого не позвали из-за сбоя. */
const lostTo = (userId: string) =>
  `Желающий ${userId} недоступен: сервис людей молчит — приглашение не отправлено и не повторится`;

const warnings = () => ctx.logs.filter((l) => l.level === 'warn');

describe('InviteWishersEr — course-желания', () => {
  it('курс начинается с модуля потока — публикуется wish.invited с адресацией', async () => {
    const w = courseWish('expressed');
    seed(w);
    courseAnswers([COURSE]);

    expectOk(await makeEr().handle(created()));

    expect(ctx.published).toHaveLength(1);
    expect(ctx.published[0]).toMatchObject({
      name: WishEvents.invited.name,
      aggregateId: w.uuid,
      payload: {
        userId: USER,
        telegramId: TELEGRAM,
        streamId: STREAM,
        targetKind: 'course',
        courseId: COURSE,
      },
    });
  });

  it('цель не совпала — желание не зовётся, поток и люди не спрашиваются', async () => {
    seed(courseWish('expressed'));

    expectOk(await makeEr().handle(created()));

    expect(ctx.published).toEqual([]);
    expect(streams.received).toEqual([]);
    expect(users.received).toEqual([]);
  });
});

describe('InviteWishersEr — module-желания', () => {
  it('поток на любой модуль: тот же модуль приглашается; спрошен getSameModules', async () => {
    const w = moduleWish('expressed');
    seed(w);

    expectOk(await makeEr().handle(created()));

    expect(asked()[0]).toEqual({
      uc: 'getSameModules',
      input: { moduleId: MODULE, moduleIds: [MODULE] },
    });
    expect(ctx.published).toHaveLength(1);
    expect(ctx.published[0]).toMatchObject({
      aggregateId: w.uuid,
      payload: {
        userId: USER,
        telegramId: TELEGRAM,
        streamId: STREAM,
        targetKind: 'module',
        moduleId: MODULE,
      },
    });
  });

  it('смешанные желания: course и module приглашаются независимо, один батч на вид', async () => {
    seed(courseWish('expressed'), moduleWish('confirmed'));
    courseAnswers([COURSE]);

    expectOk(await makeEr().handle(created()));

    expect(ctx.published).toHaveLength(2);
    expect(
      asked()
        .map(({ uc }) => uc)
        .sort(),
    ).toEqual([
      'getCoursesStartingWithModule',
      'getSameModules',
      'getStreamPresence',
      'getUsersByIds',
    ]);
  });
});

describe('InviteWishersEr — кого приглашать', () => {
  it('желаний нет — никто не спрашивается, событий нет', async () => {
    expectOk(await makeEr().handle(created()));
    expect(asked()).toEqual([]);
    expect(ctx.published).toEqual([]);
  });
});

describe('InviteWishersEr — поток и адресаты', () => {
  it('адресат неизвестен — пропуск с предупреждением, остальные приглашены', async () => {
    const reachable = moduleWish('expressed', MODULE, USER);
    seed(reachable, moduleWish('expressed', MODULE, OTHER_USER));

    expectOk(await makeEr().handle(created()));

    expect(ctx.published.map((e) => e.aggregateId)).toEqual([reachable.uuid]);
    expect(warnings()).toEqual([
      expect.objectContaining({
        source: 'inviteWishers',
        message: expect.stringContaining(OTHER_USER),
      }),
    ]);
  });
});

describe('InviteWishersEr — отказ других модулей', () => {
  it('отказ курсов → ошибка, ничего не опубликовано, лог и запись в oplog', async () => {
    seed(moduleWish('expressed'));
    course.answer(GetSameModulesUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    const error = expectErr(
      await makeEr().handle(created()),
      'SERVER_INTERNAL',
    );

    expect(ctx.published).toEqual([]);
    expect(ctx.logs).toContainEqual(
      expect.objectContaining({ level: 'error', source: 'inviteWishers' }),
    );
    expect(ctx.oplog.records).toEqual([
      expect.objectContaining({
        module: 'wish',
        op: 'inviteWishers',
        kind: 'eventReaction',
        result: { ok: false, error },
      }),
    ]);
  });
});

describe('InviteWishersEr — сервис людей молчит', () => {
  it('в копии не все — недоступный пропущен с предупреждением о потере, остальные приглашены', async () => {
    const reachable = moduleWish('expressed', MODULE, USER);
    seed(reachable, moduleWish('expressed', MODULE, OTHER_USER));
    knownUsers([USER], [OTHER_USER]);

    expectOk(await makeEr().handle(created()));

    expect(ctx.published.map((e) => e.aggregateId)).toEqual([reachable.uuid]);
    expect(warnings().map((l) => l.message)).toEqual([lostTo(OTHER_USER)]);
  });

  it('в копии никого — реакция не отказывает, предупреждение о каждом', async () => {
    seed(
      moduleWish('expressed', MODULE, USER),
      moduleWish('expressed', MODULE, OTHER_USER),
    );
    users.answer(GetUsersByIdsUcDef, () =>
      CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' }),
    );

    expectOk(await makeEr().handle(created()));

    expect(ctx.published).toEqual([]);
    expect(warnings().map((l) => l.message)).toEqual([
      lostTo(USER),
      lostTo(OTHER_USER),
    ]);
  });
});

describe('InviteWishersEr — отказ пользователей', () => {
  it('отказ пользователей → ошибка, ничего не опубликовано', async () => {
    seed(moduleWish('expressed'));
    users.answer(GetUsersByIdsUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await makeEr().handle(created()), 'SERVER_INTERNAL');

    expect(ctx.published).toEqual([]);
  });
});

describe('InviteWishersEr — идемпотентность (D-47)', () => {
  // Желание помнит приглашённые потоки (`invitedStreamIds`),
  // повторное stream.created (новый eventId) не публикует wish.invited.
  it('повтор stream.created с новым eventId — Ok, хранилище и события не меняются', async () => {
    seed(moduleWish('expressed'));
    const er = makeEr();
    await expect(
      expectIdempotentReaction({
        event: created(),
        deliver: (event) => er.handle(event),
        published: ctx.published,
        state: () => structuredClone(wishes.saved),
      }),
    ).resolves.toBeUndefined();
  });
});
