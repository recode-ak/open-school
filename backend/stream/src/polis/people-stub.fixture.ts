import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';

/** Сервис людей для тестов операций: всех, кого не назвали, зовут одинаково. */
export class PeopleStub {
  /** Имена по id; `undefined` — сервис человека не знает. */
  readonly names = new Map<string, string | undefined>();
  isSilent = false;

  readonly facade = new StubFacade(UserModuleDef).answer(
    GetUsersByIdsUcDef,
    ({ userIds }) =>
      this.isSilent
        ? ok({ users: [], unavailable: userIds })
        : ok({
            users: userIds.flatMap((uuid) => {
              const name = this.names.has(uuid)
                ? this.names.get(uuid)
                : 'Айгерим';
              return name === undefined ? [] : [{ uuid, name }];
            }) as never[],
            unavailable: [],
          }),
  );
}
