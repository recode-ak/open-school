import { describe, expect, it } from 'bun:test';
import { MemberModuleDef, type MemberSubject } from '@o-scl/domain/member';
import { type Caller, UserCaller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetMeUc } from './get-me.uc';
import {
  asPerson,
  asSystem,
  makeEnv,
  PERSON_ID,
  REQ,
} from './member-uc.fixture';

const getMe = (caller: Caller<MemberSubject>) =>
  new GetMeUc(makeEnv().deps, MemberModuleDef).handle({}, caller, REQ);

/** Человек с одной ролью или со всеми. */
const holding = (...roles: string[]) =>
  new UserCaller<MemberSubject>({
    uuid: PERSON_ID,
    isModerator: () => roles.includes('MODERATOR'),
    isAuthor: () => roles.includes('AUTHOR'),
    isSchoolMentor: () => roles.includes('MENTOR'),
    isSchoolOrganizer: () => roles.includes('ORGANIZER'),
  });

describe('GetMeUc', () => {
  it('ролей нет — uuid и пустой список', async () => {
    expect(expectOk(await getMe(asPerson))).toEqual({
      userId: PERSON_ID,
      roles: [],
    });
  });

  it.each(['MODERATOR', 'AUTHOR', 'MENTOR', 'ORGANIZER'] as const)(
    'одна роль — только она: %s',
    async (role) => {
      expect(expectOk(await getMe(holding(role))).roles).toEqual([role]);
    },
  );

  it('ролей несколько — все', async () => {
    const all = ['MODERATOR', 'AUTHOR', 'MENTOR', 'ORGANIZER'] as const;
    expect(expectOk(await getMe(holding(...all))).roles).toEqual([...all]);
  });

  it('система — отказ: «я» у неё нет', async () => {
    expectErr(await getMe(asSystem), 'UNAUTHORIZED');
  });
});
