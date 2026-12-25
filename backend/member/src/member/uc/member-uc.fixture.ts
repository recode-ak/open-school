import type { MemberState, MemberSubject } from '@o-scl/domain/member';
import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { ok, SystemCaller, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { StubFacade, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { MemberRepoFake } from '../member.repo.fake';

/** Общие данные тестов UC участника: фейк репозитория, `user` — `StubFacade`. */
export const REQ = TEST_TRACE;
export const T0 = Date.UTC(2026, 5, 1, 10);
export const T1 = Date.UTC(2026, 5, 2, 12);

export const MODERATOR_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const PERSON_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const OTHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
/** Человека с этим uuid нет и в `user`. */
export const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';
/** Сервис людей молчит, а в копии его нет. */
export const SILENT_ID = '88888888-8888-4888-8888-888888888888';

export const memberState = (
  overrides: Partial<MemberState> = {},
): MemberState => ({
  uuid: PERSON_ID,
  roles: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...overrides,
});

const caller = (uuid: string, moderator: boolean) =>
  new UserCaller<MemberSubject>({
    uuid,
    isModerator: () => moderator,
    isAuthor: () => false,
    isSchoolMentor: () => false,
    isSchoolOrganizer: () => false,
  });

export const asModerator = caller(MODERATOR_ID, true);
/** Сам человек, не модератор. */
export const asPerson = caller(PERSON_ID, false);

/** Вызов от системы: субъекта у него нет. */
export const asSystem = new SystemCaller<MemberSubject>({
  kind: 'app',
  module: 'probe',
  name: 'probe',
});

/** Окружение UC: часы на `T1`; `user` знает всех, кроме `UNKNOWN_ID` и `SILENT_ID`. */
export function makeEnv() {
  const members = new MemberRepoFake();
  const users = new StubFacade(UserModuleDef);
  users.answer(GetUsersByIdsUcDef, ({ userIds }) =>
    ok({
      users: userIds
        .filter((uuid) => uuid !== UNKNOWN_ID && uuid !== SILENT_ID)
        .map((uuid) => ({ uuid, name: 'Иван', telegramId: 1, createdAt: T0 })),
      unavailable: userIds.filter((uuid) => uuid === SILENT_ID),
    }),
  );
  return {
    deps: {
      app: testAppContext({ at: T1 }).app,
      facades: new ModuleFacades([users]),
      members,
    },
    members,
    users,
    stored: (uuid: string) => members.restoredOrThrow(uuid).snapshot(),
  };
}
