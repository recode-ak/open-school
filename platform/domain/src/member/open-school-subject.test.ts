import { describe, expect, it } from 'bun:test';
import type { UserView } from '@o-scl/domain/user/contract';
import type { MemberView } from './member/member.ar';
import { OpenSchoolSubject, type SchoolRole } from './open-school-subject';

// Субъект приложения: ответы из трёх источников — учётной записи, участника и
// списка школы. Роль MENTOR записи и менторство школы — разные вещи.

const account = (overrides: Partial<UserView> = {}): UserView => ({
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Иван',
  createdAt: 1,
  updatedAt: 1,
  version: 0,
  ...overrides,
});

const member = (overrides: Partial<MemberView> = {}): MemberView => ({
  uuid: account().uuid,
  roles: [],
  ...overrides,
});

const subject = (
  overrides: Partial<UserView> = {},
  sources: { member?: MemberView; school?: readonly SchoolRole[] } = {},
) =>
  OpenSchoolSubject.of({
    account: account(overrides),
    member: sources.member,
    school: sources.school ?? [],
  });

/** Все вопросы о ролях разом: видно и лишнее «да». */
const rolesOf = (one: OpenSchoolSubject) => ({
  admin: one.isAdmin(),
  author: one.isAuthor(),
  mentor: one.isSchoolMentor(),
  organizer: one.isSchoolOrganizer(),
});

const NOBODY = { admin: false, author: false, mentor: false, organizer: false };

describe('OpenSchoolSubject: роли', () => {
  type Sources = Parameters<typeof subject>[1];
  const AUTHOR = member({ roles: ['AUTHOR'] });

  it.each<[string, Partial<UserView>, Sources, Partial<typeof NOBODY>]>([
    ['участника нет, в списке школы нет — никто', {}, {}, {}],
    ['участник без ролей — никто', {}, { member: member() }, {}],
    ['роль ADMIN записи', { roles: ['ADMIN'] }, {}, { admin: true }],
    ['признак admin записи', { admin: true }, {}, { admin: true }],
    ['роль AUTHOR участника', {}, { member: AUTHOR }, { author: true }],
    ['роль AUTHOR записи автором не делает', { roles: ['AUTHOR'] }, {}, {}],
    ['ментор по списку школы', {}, { school: ['MENTOR'] }, { mentor: true }],
    [
      'организатор по списку школы',
      {},
      { school: ['ORGANIZER'] },
      { organizer: true },
    ],
    ['роль MENTOR записи ментором не делает', { roles: ['MENTOR'] }, {}, {}],
    [
      'роли из всех источников вместе',
      { admin: true },
      { member: AUTHOR, school: ['MENTOR', 'ORGANIZER'] },
      { admin: true, author: true, mentor: true, organizer: true },
    ],
  ])('%s', (_, record, sources, expected) => {
    expect(rolesOf(subject(record, sources))).toEqual({
      ...NOBODY,
      ...expected,
    });
  });
});

describe('OpenSchoolSubject: сведения о человеке', () => {
  it('uuid, имя и часовой пояс — из учётной записи', () => {
    const one = subject({ timeZone: 'Asia/Almaty' });

    expect(one.uuid).toBe(account().uuid);
    expect(one.name()).toBe('Иван');
    expect(one.timeZone()).toBe('Asia/Almaty');
    expect(subject().timeZone()).toBeUndefined();
  });

  it.each([
    { nameSource: undefined, expected: false },
    { nameSource: 'given' as const, expected: false },
    { nameSource: 'default' as const, expected: true },
  ])(
    'isNameDefault: nameSource $nameSource — $expected',
    ({ nameSource, expected }) => {
      expect(subject({ nameSource }).isNameDefault()).toBe(expected);
    },
  );

  it.each([
    { known: undefined, directChannel: undefined, reachable: true },
    { known: member(), directChannel: undefined, reachable: true },
    {
      known: member({ directChannel: 'open' }),
      directChannel: 'open' as const,
      reachable: true,
    },
    {
      known: member({ directChannel: 'blocked' }),
      directChannel: 'blocked' as const,
      reachable: false,
    },
  ])(
    'личка бота из участника: $directChannel — можно ли писать: $reachable',
    ({ known, directChannel, reachable }) => {
      const one = subject({}, known === undefined ? {} : { member: known });

      expect(one.directChannel()).toBe(directChannel);
      expect(one.isDirectChannelReachable()).toBe(reachable);
    },
  );

  it('в JSON нет номера Telegram и ника', () => {
    const json = JSON.stringify(subject());

    expect(json).toContain(account().uuid);
    expect(json).not.toContain('987654');
    expect(json).not.toContain('ivan_u7');
  });
});
