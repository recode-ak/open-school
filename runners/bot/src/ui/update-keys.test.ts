import { describe, expect, test } from 'bun:test';
import { TestUpdates } from 'dmg-ui/tg-bot/testing';
import { privateBotStatus } from '../../tests/helpers/private-bot-status';
import { UpdateKeys } from './update-keys';

// Ключ приёма апдейта: чат — ключ очереди (`UpdateKeys.chat`). Чистый разбор
// сырого апдейта: форме не верят, кривой апдейт — без ключа.

const PERSON = 1001;
const GROUP = -100_123;
const COMMUNITY = -100_123_456_789;
const STUDENT_GROUP = -100_555_000_111;
const FOREIGN = -1_007_777_777_777;
const FROM = { id: PERSON, is_bot: false, first_name: 'Тест' };

const updates = new TestUpdates();

const chatOf = (update: unknown) =>
  UpdateKeys.chat(update, String(COMMUNITY), String(STUDENT_GROUP));

/** Нажатие на inline-сообщении: чата в апдейте нет. */
const inlinePress = () => ({
  update_id: 903,
  callback_query: {
    id: 'cq903',
    from: FROM,
    chat_instance: '-1',
    inline_message_id: 'im1',
    data: 'k3f9a1',
  },
});

/** Нажатие на сообщении группы. */
const groupPress = (data: string) => {
  const update = updates.press(PERSON, data, 1);
  const message = {
    ...update.callback_query.message,
    chat: { id: GROUP, type: 'supergroup', title: 'Группа' },
  };
  return { ...update, callback_query: { ...update.callback_query, message } };
};

describe('UpdateKeys.chat: ключ очереди', () => {
  test('чат сообщения или нажатия; нажатие без сообщения — отправитель; текст группы — группа', () => {
    const keys = [
      chatOf(updates.text(PERSON, 'привет')),
      chatOf(updates.press(PERSON, 'k3f9a1', 1)),
      chatOf(inlinePress()),
      chatOf(updates.groupText(GROUP, PERSON, 'привет')),
      chatOf(groupPress('k3f9a1')),
    ];

    expect(keys).toEqual([PERSON, PERSON, PERSON, GROUP, GROUP]);
  });

  test.each([
    ['chat_member', () => updates.joined(COMMUNITY, PERSON, PERSON)],
    ['my_chat_member', () => updates.botAdded(COMMUNITY, PERSON)],
    ['chat_join_request', () => updates.joinRequest(COMMUNITY, PERSON)],
  ])('%s группы сообщества — ключ chat.id группы', (_, make) => {
    expect(chatOf(make())).toBe(COMMUNITY);
  });

  test.each([
    [
      'chat_member: вступил',
      () => updates.joined(STUDENT_GROUP, PERSON, PERSON),
    ],
    ['chat_member: вышел', () => updates.left(STUDENT_GROUP, PERSON, PERSON)],
    [
      'my_chat_member: бота добавили',
      () => updates.botAdded(STUDENT_GROUP, PERSON),
    ],
    [
      'my_chat_member: бота убрали',
      () => updates.botRemoved(STUDENT_GROUP, PERSON),
    ],
    ['chat_join_request', () => updates.joinRequest(STUDENT_GROUP, PERSON)],
  ])('%s группы студентов — ключ chat.id группы студентов', (_, make) => {
    expect(chatOf(make())).toBe(STUDENT_GROUP);
  });

  test.each([['kicked'], ['member']] as const)(
    'личный my_chat_member (%s) — ключ chat.id человека: блокировка и разблокировка не обгоняют друг друга',
    (status) => {
      expect(chatOf(privateBotStatus(PERSON, status))).toBe(PERSON);
    },
  );

  test.each([
    ['chat_member', () => updates.joined(FOREIGN, PERSON, PERSON)],
    ['my_chat_member', () => updates.botAdded(FOREIGN, PERSON)],
    ['chat_join_request', () => updates.joinRequest(FOREIGN, PERSON)],
  ])('%s прочей группы — без очереди', (_, make) => {
    expect(chatOf(make())).toBeUndefined();
  });

  test.each([
    ['группа сообщества', COMMUNITY],
    ['группа студентов', STUDENT_GROUP],
  ])(
    'id группы (%s) сравнивается точно: соседний и обратный id — без очереди',
    (_, group) => {
      expect(chatOf(updates.joined(group - 1, PERSON, PERSON))).toBeUndefined();
      expect(chatOf(updates.joined(-group, PERSON, PERSON))).toBeUndefined();
    },
  );

  test('текст в группе школы — ключ той же группы, как у участников', () => {
    expect([
      chatOf(updates.groupText(COMMUNITY, PERSON, 'привет')),
      chatOf(updates.groupText(STUDENT_GROUP, PERSON, 'привет')),
    ]).toEqual([COMMUNITY, STUDENT_GROUP]);
  });

  test('не апдейт и непригодная форма — без ключа, не бросает', () => {
    const broken: unknown[] = [
      null,
      undefined,
      'апдейт',
      42,
      {},
      { update_id: 'x' },
      { update_id: 1, message: { chat: { id: 'чат', type: 'private' } } },
      { update_id: 1, message: { chat: null } },
    ];

    expect(broken.map((update) => chatOf(update))).toEqual(
      broken.map(() => undefined),
    );
  });
});
