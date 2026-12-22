import { describe, expect, it } from 'bun:test';
import type { UserView } from '@o-scl/domain/user/contract';
import { OpenSchoolSubject, type SchoolRole } from './open-school-subject';

// Субъект приложения: ответы из двух источников — учётной записи и списка
// школы. Роль MENTOR записи и менторство школы — разные вещи.

const account = (overrides: Partial<UserView> = {}): UserView => ({
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Иван',
  roles: ['GUEST'],
  createdAt: 1,
  updatedAt: 1,
  version: 0,
  ...overrides,
});

const subject = (
  overrides: Partial<UserView> = {},
  school: readonly SchoolRole[] = [],
) => OpenSchoolSubject.of({ account: account(overrides), school });

/** Все вопросы о ролях разом: видно и лишнее «да». */
const rolesOf = (one: OpenSchoolSubject) => ({
  admin: one.isAdmin(),
  author: one.isAuthor(),
  mentor: one.isSchoolMentor(),
  organizer: one.isSchoolOrganizer(),
});

const NOBODY = { admin: false, author: false, mentor: false, organizer: false };

describe('OpenSchoolSubject: роли', () => {
  it.each<[string, Partial<UserView>, SchoolRole[], Partial<typeof NOBODY>]>([
    ['гость вне списка школы — никто', {}, [], {}],
    ['роль ADMIN записи', { roles: ['ADMIN'] }, [], { admin: true }],
    ['признак admin записи', { admin: true }, [], { admin: true }],
    ['роль AUTHOR записи', { roles: ['AUTHOR'] }, [], { author: true }],
    ['ментор по списку школы', {}, ['MENTOR'], { mentor: true }],
    ['организатор по списку школы', {}, ['ORGANIZER'], { organizer: true }],
    ['роль MENTOR записи ментором не делает', { roles: ['MENTOR'] }, [], {}],
    [
      'роли из обоих источников вместе',
      { roles: ['ADMIN', 'AUTHOR'] },
      ['MENTOR', 'ORGANIZER'],
      { admin: true, author: true, mentor: true, organizer: true },
    ],
  ])('%s', (_, record, school, expected) => {
    expect(rolesOf(subject(record, school))).toEqual({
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
    { directChannel: undefined, reachable: true },
    { directChannel: 'open' as const, reachable: true },
    { directChannel: 'blocked' as const, reachable: false },
  ])(
    'личка бота $directChannel — можно ли писать: $reachable',
    ({ directChannel, reachable }) => {
      const one = subject({ directChannel });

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
