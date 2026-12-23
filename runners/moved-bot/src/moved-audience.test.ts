import { describe, expect, test } from 'bun:test';
import { MovedAudience } from './moved-audience';

const user = (uuid: string, telegramId: number) => ({ uuid, telegramId });

/** Запись участника: uuid — человека; личка неизвестна — поля нет. */
const member = (uuid: string, directChannel?: 'open' | 'blocked') => ({
  uuid,
  ...(directChannel !== undefined ? { directChannel } : {}),
});

describe('MovedAudience — кому рассылка «бот переехал»', () => {
  test('порядок: студенты, затем заполнявшие анкету, затем остальные', () => {
    const audience = new MovedAudience({
      users: [user('guest', 1), user('respondent', 2), user('student', 3)],
      members: [],
      students: [{ userId: 'student', status: 'active' }],
      questionnaires: [{ respondentId: 'respondent', status: 'completed' }],
    });

    expect(audience.recipients()).toEqual([
      { chatId: 3, group: 'student' },
      { chatId: 2, group: 'questionnaire' },
      { chatId: 1, group: 'other' },
    ]);
  });

  test('студент с анкетой — один раз, как студент', () => {
    const audience = new MovedAudience({
      users: [user('student', 3)],
      members: [],
      students: [
        { userId: 'student', status: 'active' },
        { userId: 'student', status: 'active' },
      ],
      questionnaires: [{ respondentId: 'student', status: 'completed' }],
    });

    expect(audience.recipients()).toEqual([{ chatId: 3, group: 'student' }]);
  });

  test('анкета начата, но не заполнена — тоже «анкета»; приглашён и не начал — остальные', () => {
    const audience = new MovedAudience({
      users: [user('started', 1), user('invited', 2)],
      members: [],
      students: [],
      questionnaires: [
        { respondentId: 'started', status: 'in_progress' },
        { respondentId: 'invited', status: 'invited' },
      ],
    });

    expect(audience.recipients()).toEqual([
      { chatId: 1, group: 'questionnaire' },
      { chatId: 2, group: 'other' },
    ]);
  });

  test('заблокировал бота — пропуск и счёт; личка — из записи участника с uuid человека', () => {
    const audience = new MovedAudience({
      users: [user('open', 1), user('blocked', 2), user('unknown', 3)],
      members: [
        member('unknown'),
        member('blocked', 'blocked'),
        member('open', 'open'),
      ],
      students: [{ userId: 'blocked', status: 'active' }],
      questionnaires: [],
    });

    expect(audience.recipients()).toEqual([
      { chatId: 1, group: 'other' },
      { chatId: 3, group: 'other' },
    ]);
    expect(audience.blocked()).toBe(1);
  });

  test('записи участника нет — адресат, что бы ни лежало в записи пользователя', () => {
    const stale = { ...user('stale', 1), directChannel: 'blocked' };
    const audience = new MovedAudience({
      users: [stale],
      members: [member('other', 'blocked')],
      students: [],
      questionnaires: [],
    });

    expect(audience.recipients()).toEqual([{ chatId: 1, group: 'other' }]);
    expect(audience.blocked()).toBe(0);
  });

  test('число адресатов по группам — для сухого прогона', () => {
    const audience = new MovedAudience({
      users: [user('a', 1), user('b', 2), user('c', 3)],
      members: [],
      students: [
        { userId: 'a', status: 'active' },
        { userId: 'b', status: 'advanced' },
      ],
      questionnaires: [],
    });

    expect(audience.counts()).toEqual({
      student: 2,
      questionnaire: 0,
      other: 1,
    });
  });

  test('отклонённая заявка в поток — не студент', () => {
    const audience = new MovedAudience({
      users: [user('declined', 1)],
      members: [],
      students: [{ userId: 'declined', status: 'declined' }],
      questionnaires: [],
    });

    expect(audience.recipients()).toEqual([{ chatId: 1, group: 'other' }]);
  });

  test('Telegram id не целый положительный — не адресат', () => {
    const audience = new MovedAudience({
      users: [user('group', -100), user('zero', 0), user('ok', 5)],
      members: [],
      students: [],
      questionnaires: [],
    });

    expect(audience.recipients()).toEqual([{ chatId: 5, group: 'other' }]);
  });

  test('две записи с одним Telegram id — один раз, по старшей группе', () => {
    const audience = new MovedAudience({
      users: [user('first', 7), user('second', 7)],
      members: [],
      students: [{ userId: 'second', status: 'active' }],
      questionnaires: [],
    });

    expect(audience.recipients()).toEqual([{ chatId: 7, group: 'student' }]);
  });

  test('заблокировавшие — счёт по Telegram id', () => {
    const audience = new MovedAudience({
      users: [user('a', 1), user('b', 1)],
      members: [member('a', 'blocked'), member('b', 'blocked')],
      students: [],
      questionnaires: [],
    });

    expect(audience.blocked()).toBe(1);
  });
});
