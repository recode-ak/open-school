import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import {
  GetMemberUcDef,
  MemberErrors,
  MemberModuleDef,
  type MemberView,
  OpenSchoolSubject,
} from '@o-scl/domain/member/contract';
import {
  GetUserByTelegramIdUcDef,
  GetUsersByIdsUcDef,
  UserErrors,
  UserModuleDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import {
  CoreErrors,
  err,
  GuestCaller,
  ok,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { expectErr, expectOk, TempDir, testTrace } from 'dmg-core/testing';
import { ConsoleLogger } from './console-logger';
import { OpenSchoolApp } from './open-school-app';
import { OpenSchoolCallerResolver } from './open-school-caller-resolver';
import { polisSource } from './polis-source';
import { SchoolRoster } from './school/school-roster';
import { usersSource } from './users-source';

// Резолвер `Caller` корня сборки (D-50): идентичность из транспорта →
// человек на входе; человека и участника читают UC `user` и `member` от
// системы (D-51), субъект — `OpenSchoolSubject`. Его ответы — в
// `open-school-subject.test.ts`.

/** Запись `users.json`: даты — числа (мс UTC). */
const KNOWN = {
  uuid: '22222222-2222-4222-8222-222222222222',
  name: 'Известный пользователь',
  telegramId: 1,
  createdAt: Date.UTC(2026, 5, 1),
};
/** Запись `members.json` того же человека. */
const MEMBER = {
  uuid: KNOWN.uuid,
  roles: ['MODERATOR', 'AUTHOR'],
  directChannel: 'blocked',
  createdAt: Date.UTC(2026, 5, 1),
};
const UNKNOWN = '33333333-3333-4333-8333-333333333333';

/** Ответ модуля `user` о человеке. */
const viewOf = (overrides: Partial<UserView> = {}): UserView => ({
  uuid: KNOWN.uuid,
  name: KNOWN.name,
  telegramId: KNOWN.telegramId,
  createdAt: 1,
  ...overrides,
});

/** Ответ модуля `member` о нём же. */
const memberOf = (overrides: Partial<MemberView> = {}): MemberView => ({
  uuid: KNOWN.uuid,
  roles: [],
  ...overrides,
});

/** Ответ `getUsersByIds`: известные люди. */
const found = (...users: UserView[]) => ok({ users, unavailable: [] });

type Dispatch = ConstructorParameters<
  typeof OpenSchoolCallerResolver
>[0]['dispatch'];
type Call = Parameters<Dispatch>;

/** Ответы операций, которые зовёт резолвер; участника нет — обычный случай. */
type Answers = {
  readonly getUsersByIds?: unknown;
  readonly getUserByTelegramId?: unknown;
  readonly getMember?: unknown;
};

/** Резолвер над подменой api; `calls` — что и от кого он вызвал, по порядку. */
const resolverOver = (answers: Answers, roster = new SchoolRoster([], [])) => {
  const calls: Call[] = [];
  const known: Record<string, unknown> = {
    getMember: err({ code: MemberErrors.NOT_FOUND.code }),
    ...answers,
  };
  const api = {
    dispatch: async (...args: Call) => {
      calls.push(args);
      return known[args[1].uc];
    },
  };
  return {
    resolver: new OpenSchoolCallerResolver(api as never, roster),
    calls,
    ucs: () => calls.map(([, command]) => command.uc),
  };
};

describe('OpenSchoolCallerResolver: приложение целиком', () => {
  let tmp: TempDir;
  let dir: string;
  let app: OpenSchoolApp;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-callers-');
    dir = tmp.path;
    await Bun.write(join(dir, 'users', 'users.json'), JSON.stringify([KNOWN]));
    await Bun.write(
      join(dir, 'members', 'members.json'),
      JSON.stringify([MEMBER]),
    );
    app = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir: dir,
        users: usersSource(dir, undefined),
        openPolis: polisSource(undefined),
        communityGroup: { id: 1, url: 'https://t.me/test-comm' },
        studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
      },
      { logger: new ConsoleLogger() },
    );
  });

  afterAll(async () => {
    tmp.dispose();
  });

  test('найденный пользователь — UserCaller, субъект — OpenSchoolSubject по записям человека и участника', async () => {
    const caller = expectOk(await app.callers.resolve(KNOWN.uuid, testTrace()));

    expect(caller).toBeInstanceOf(UserCaller);
    const subject = caller.subject();
    expect(subject).toBeInstanceOf(OpenSchoolSubject);
    expect(subject?.uuid).toBe(KNOWN.uuid);
    expect(subject?.name()).toBe(KNOWN.name);
    expect(subject?.isModerator()).toBe(true);
    expect(subject?.isAuthor()).toBe(true);
    expect(subject?.isDirectChannelReachable()).toBe(false);
  });

  test('неизвестный uuid — GuestCaller', async () => {
    const caller = expectOk(await app.callers.resolve(UNKNOWN, testTrace()));

    expect(caller).toBeInstanceOf(GuestCaller);
  });
});

describe('OpenSchoolCallerResolver.resolve (подмена api)', () => {
  test('человек, затем участник — от SystemCaller (D-51) с тем же следом', async () => {
    const trace = testTrace();
    const { resolver, calls } = resolverOver({
      getUsersByIds: found(viewOf()),
    });

    await resolver.resolve(KNOWN.uuid, trace);

    expect(calls.map(([module, command]) => [module, command])).toEqual([
      [UserModuleDef, GetUsersByIdsUcDef.command({ userIds: [KNOWN.uuid] })],
      [MemberModuleDef, GetMemberUcDef.command({ uuid: KNOWN.uuid })],
    ]);
    for (const [, , caller, passed] of calls) {
      expect(caller).toBeInstanceOf(SystemCaller);
      expect((caller as SystemCaller).from).toEqual({
        kind: 'app',
        module: 'open-school-app',
        name: 'resolveCaller',
      });
      expect(passed).toBe(trace);
    }
  });

  test('человека нет в ответе — GuestCaller, участника не читает', async () => {
    const { resolver, ucs } = resolverOver({ getUsersByIds: found() });

    const caller = expectOk(await resolver.resolve(KNOWN.uuid, testTrace()));

    expect(caller).toBeInstanceOf(GuestCaller);
    expect(ucs()).toEqual(['getUsersByIds']);
  });

  test('прочий отказ getUsersByIds — исключение с кодом (ERR-01)', async () => {
    const { resolver } = resolverOver({
      getUsersByIds: err({ code: 'UNAUTHORIZED' }),
    });

    await expect(resolver.resolve(KNOWN.uuid, testTrace())).rejects.toThrow(
      'UNAUTHORIZED',
    );
  });

  test('без uuid api не вызывается', async () => {
    const { resolver, calls } = resolverOver({});

    const caller = expectOk(await resolver.resolve(undefined, testTrace()));

    expect(caller).toBeInstanceOf(GuestCaller);
    expect(calls).toHaveLength(0);
  });

  test('человека нет в списках школы — школьных ролей нет', async () => {
    const { resolver } = resolverOver(
      { getUsersByIds: found(viewOf()) },
      new SchoolRoster([UNKNOWN], [UNKNOWN]),
    );

    const subject = expectOk(
      await resolver.resolve(KNOWN.uuid, testTrace()),
    ).subject();

    expect(subject?.isSchoolMentor()).toBe(false);
    expect(subject?.isSchoolOrganizer()).toBe(false);
  });
});

describe('OpenSchoolCallerResolver.resolveByTelegramId', () => {
  test('getUserByTelegramId — от SystemCaller с тем же следом; найден — UserCaller', async () => {
    const trace = testTrace();
    const { resolver, calls } = resolverOver({
      getUserByTelegramId: ok(viewOf()),
    });

    const caller = expectOk(await resolver.resolveByTelegramId(1, trace));

    const [call] = calls;
    if (call === undefined) throw new Error('getUserByTelegramId не вызван');
    const [module, command, from, passed] = call;
    expect(module).toBe(UserModuleDef);
    expect(command).toEqual(
      GetUserByTelegramIdUcDef.command({ telegramId: 1 }),
    );
    expect(from).toBeInstanceOf(SystemCaller);
    expect(passed).toBe(trace);
    expect(caller).toBeInstanceOf(UserCaller);
    expect(caller.subject()?.uuid).toBe(KNOWN.uuid);
  });

  test('ник не сверяет: по номеру спрашивают и группа, и доставка, а ника Telegram там нет', async () => {
    const { resolver, ucs } = resolverOver({
      getUserByTelegramId: ok(viewOf({ nick: 'known_nick' })),
    });

    await resolver.resolveByTelegramId(1, testTrace());

    expect(ucs()).toEqual(['getUserByTelegramId', 'getMember']);
  });

  test('USER_TELEGRAM_NOT_FOUND — GuestCaller', async () => {
    const { resolver } = resolverOver({
      getUserByTelegramId: err({ code: UserErrors.TELEGRAM_NOT_FOUND.code }),
    });

    const caller = expectOk(await resolver.resolveByTelegramId(1, testTrace()));

    expect(caller).toBeInstanceOf(GuestCaller);
  });

  test('прочий отказ — исключение с кодом (ERR-01)', async () => {
    const { resolver } = resolverOver({
      getUserByTelegramId: err({ code: 'UNAUTHORIZED' }),
    });

    await expect(resolver.resolveByTelegramId(1, testTrace())).rejects.toThrow(
      'UNAUTHORIZED',
    );
  });
});

// Недоступен — не гость: гостем человек молча потерял бы права.
describe('OpenSchoolCallerResolver: сервис людей молчит', () => {
  const SILENT = CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' });

  test.each([
    {
      title: 'resolve, отказ чтения',
      answers: { getUsersByIds: SILENT },
      personBy: (resolver: OpenSchoolCallerResolver) =>
        resolver.resolve(KNOWN.uuid, testTrace()),
    },
    {
      title: 'resolve, человек в `unavailable`',
      answers: {
        getUsersByIds: ok({ users: [], unavailable: [KNOWN.uuid] }),
      },
      personBy: (resolver: OpenSchoolCallerResolver) =>
        resolver.resolve(KNOWN.uuid, testTrace()),
    },
    {
      title: 'resolveByTelegramId, отказ чтения',
      answers: { getUserByTelegramId: SILENT },
      personBy: (resolver: OpenSchoolCallerResolver) =>
        resolver.resolveByTelegramId(1, testTrace()),
    },
  ])(
    '$title — SERVICE_UNAVAILABLE, участника не читает',
    async ({ answers, personBy }) => {
      const { resolver, ucs } = resolverOver(answers);

      const error = expectErr(await personBy(resolver), 'SERVICE_UNAVAILABLE');

      expect(error.payload).toEqual({ service: 'user' });
      expect(ucs()).toHaveLength(1);
    },
  );
});

// Участник и список школы — в обоих входах одинаково: по uuid и по telegramId.
describe.each([
  {
    entry: 'resolve',
    personBy: (resolver: OpenSchoolCallerResolver) =>
      resolver.resolve(KNOWN.uuid, testTrace()),
  },
  {
    entry: 'resolveByTelegramId',
    personBy: (resolver: OpenSchoolCallerResolver) =>
      resolver.resolveByTelegramId(1, testTrace()),
  },
])('OpenSchoolCallerResolver.$entry: источники субъекта', ({ personBy }) => {
  const FOUND = {
    getUsersByIds: found(viewOf()),
    getUserByTelegramId: ok(viewOf()),
  };

  test('роль автора и личка — из участника', async () => {
    const { resolver } = resolverOver({
      ...FOUND,
      getMember: ok(memberOf({ roles: ['AUTHOR'], directChannel: 'blocked' })),
    });

    const subject = expectOk(await personBy(resolver)).subject();

    expect(subject?.isAuthor()).toBe(true);
    expect(subject?.directChannel()).toBe('blocked');
  });

  test('MEMBER_NOT_FOUND — человек без роли, личка неизвестна', async () => {
    const { resolver } = resolverOver({
      ...FOUND,
      getMember: err({ code: MemberErrors.NOT_FOUND.code }),
    });

    const caller = expectOk(await personBy(resolver));

    expect(caller).toBeInstanceOf(UserCaller);
    expect(caller.subject()?.isAuthor()).toBe(false);
    expect(caller.subject()?.directChannel()).toBeUndefined();
  });

  test('прочий отказ getMember — исключение с операцией и кодом (ERR-01)', async () => {
    const { resolver } = resolverOver({
      ...FOUND,
      getMember: err({ code: 'UNAUTHORIZED' }),
    });

    await expect(personBy(resolver)).rejects.toThrow(
      'member.getMember вернул UNAUTHORIZED',
    );
  });

  test('роли школы — из переданного списка', async () => {
    const { resolver } = resolverOver(
      FOUND,
      new SchoolRoster([KNOWN.uuid], [KNOWN.uuid]),
    );

    const subject = expectOk(await personBy(resolver)).subject();

    expect(subject?.isSchoolMentor()).toBe(true);
    expect(subject?.isSchoolOrganizer()).toBe(true);
  });
});
