import { describe, expect, it } from 'bun:test';
import type { MemberView } from './member/member.ar';
import {
  OpenSchoolSubject,
  type OpenSchoolSubjectSource,
  type SchoolRole,
} from './open-school-subject';

// Субъект приложения: ответы из трёх источников — учётной записи, участника и
// списка школы.

type Account = OpenSchoolSubjectSource['account'];

const account = (overrides: Partial<Account> = {}): Account => ({
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Иван',
  ...overrides,
});

const member = (overrides: Partial<MemberView> = {}): MemberView => ({
  uuid: account().uuid,
  roles: [],
  ...overrides,
});

const subject = (
  overrides: Partial<Account> = {},
  sources: { member?: MemberView; school?: readonly SchoolRole[] } = {},
) =>
  OpenSchoolSubject.of({
    account: account(overrides),
    member: sources.member,
    school: sources.school ?? [],
  });

/** Все вопросы о ролях разом: видно и лишнее «да». */
const rolesOf = (one: OpenSchoolSubject) => ({
  moderator: one.isModerator(),
  author: one.isAuthor(),
  mentor: one.isSchoolMentor(),
  organizer: one.isSchoolOrganizer(),
});

const NOBODY = {
  moderator: false,
  author: false,
  mentor: false,
  organizer: false,
};

describe('OpenSchoolSubject: роли', () => {
  type Sources = Parameters<typeof subject>[1];
  const AUTHOR = member({ roles: ['AUTHOR'] });
  const MODERATOR = member({ roles: ['MODERATOR'] });

  it.each<[string, Partial<Account>, Sources, Partial<typeof NOBODY>]>([
    ['участника нет, в списке школы нет — никто', {}, {}, {}],
    ['участник без ролей — никто', {}, { member: member() }, {}],
    [
      'роль MODERATOR участника',
      {},
      { member: MODERATOR },
      { moderator: true },
    ],
    ['роль AUTHOR участника', {}, { member: AUTHOR }, { author: true }],
    ['ментор по списку школы', {}, { school: ['MENTOR'] }, { mentor: true }],
    [
      'организатор по списку школы',
      {},
      { school: ['ORGANIZER'] },
      { organizer: true },
    ],
    [
      'роли из всех источников вместе',
      {},
      {
        member: member({ roles: ['MODERATOR', 'AUTHOR'] }),
        school: ['MENTOR', 'ORGANIZER'],
      },
      { moderator: true, author: true, mentor: true, organizer: true },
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

  it.each([
    { title: 'записи участника нет', known: undefined, expected: false },
    {
      title: 'запись без ролей, личка неизвестна',
      known: member(),
      expected: true,
    },
  ])('isMember: $title — $expected', ({ known, expected }) => {
    const one = subject({}, known === undefined ? {} : { member: known });

    expect(one.isMember()).toBe(expected);
  });

  it('в JSON нет номера Telegram и ника', () => {
    const json = JSON.stringify(subject());

    expect(json).toContain(account().uuid);
    expect(json).not.toContain('987654');
    expect(json).not.toContain('ivan_u7');
  });
});
