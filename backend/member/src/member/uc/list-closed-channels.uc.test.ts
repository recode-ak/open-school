import { beforeEach, describe, expect, it } from 'bun:test';
import { MemberModuleDef } from '@o-scl/domain/member';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ListClosedChannelsUc } from './list-closed-channels.uc';
import {
  asPerson,
  MODERATOR_ID,
  makeEnv,
  memberState,
  OTHER_ID,
  PERSON_ID,
  REQ,
  UNKNOWN_ID,
} from './member-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const list = (userIds: string[]) =>
  new ListClosedChannelsUc(env.deps, MemberModuleDef).handle(
    { userIds },
    asPerson,
    REQ,
  );
const idsOf = (count: number) =>
  Array.from({ length: count }, () => crypto.randomUUID());

beforeEach(() => {
  env = makeEnv();
});

describe('ListClosedChannelsUc', () => {
  it('закрытые — в порядке входа, а не хранилища', async () => {
    env.members.seed(
      memberState({ directChannel: 'blocked' }),
      memberState({ uuid: OTHER_ID, directChannel: 'blocked' }),
    );

    expect(expectOk(await list([OTHER_ID, PERSON_ID]))).toEqual({
      userIds: [OTHER_ID, PERSON_ID],
    });
    expect(expectOk(await list([PERSON_ID, OTHER_ID]))).toEqual({
      userIds: [PERSON_ID, OTHER_ID],
    });
  });

  it('личка открыта, неизвестна или записи нет — нет в ответе', async () => {
    env.members.seed(
      memberState({ directChannel: 'open' }),
      memberState({ uuid: MODERATOR_ID, roles: ['AUTHOR'] }),
      memberState({ uuid: OTHER_ID, directChannel: 'blocked' }),
    );

    expect(
      expectOk(await list([PERSON_ID, MODERATOR_ID, UNKNOWN_ID, OTHER_ID])),
    ).toEqual({ userIds: [OTHER_ID] });
  });

  it('100 человек — порог, запрос проходит; 101 — INPUT_VALIDATION', async () => {
    expect(expectOk(await list(idsOf(100)))).toEqual({ userIds: [] });
    expectErr(await list(idsOf(101)), 'INPUT_VALIDATION');
  });
});
