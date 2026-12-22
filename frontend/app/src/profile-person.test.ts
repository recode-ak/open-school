import { describe, expect, test } from 'bun:test';
import { ProfilePerson } from './profile-person';

// Человек для экрана: из профиля идут только поля показа, ник — отдельным
// аргументом (его читает `TelegramNicks`). Роли, личный канал и номер
// Telegram на экран, в данные и в уведомление попадать не должны.

const STAMP = Date.UTC(2026, 5, 1, 10);

/** Человек без ника; полей больше, чем нужно показу, — лишние на экран не идут. */
const MARINA = {
  uuid: '00000000-0000-4000-8000-0000000c0001',
  name: 'Марина Иванова',
  nameSource: 'given' as const,
  telegramId: 424_242,
  roles: ['GUEST'],
  directChannel: 'blocked' as const,
  createdAt: STAMP,
};

describe('человек для экрана', () => {
  test('поля показа и ник из аргумента; ролей, личного канала и номера нет', () => {
    expect(ProfilePerson.of(MARINA, 'marina_u7')).toStrictEqual({
      uuid: MARINA.uuid,
      name: 'Марина Иванова',
      nick: 'marina_u7',
      nameSource: 'given',
    });
  });

  test('ник — аргумент, а не поле профиля', () => {
    const outdated = { ...MARINA, nick: 'old_nick' };

    expect(ProfilePerson.of(outdated, 'marina_u7').nick).toBe('marina_u7');
  });

  test('ника и источника имени нет — нет и ключей', () => {
    const { nameSource: _, ...user } = MARINA;

    expect(ProfilePerson.of(user, undefined)).toStrictEqual({
      uuid: MARINA.uuid,
      name: 'Марина Иванова',
    });
  });
});
