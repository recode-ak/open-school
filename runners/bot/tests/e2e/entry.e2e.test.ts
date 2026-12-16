import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';

// Вход в бота на боевой сборке (grammy, подставной Telegram, мир
// `core-education`):
// - П: первый `/start` нового человека — регистрация гостя и меню;
//   первый текст без экрана — меню; команда `/study` с аргументами — хаб;
// - С: перезапуск посреди экрана — кнопка прежнего сообщения правит его же;
// - Н: тексты проекта вместо текстов беседы (`closed`, `unknownRef` в
//   `OPEN_SCHOOL_BOT_TEXTS`); лог всей сборки без данных человека.
// Граница: тексты — снимки; разбор команд (регистр, `@бот`, параметр
// `/start`), `/help`, `/cancel`, `/back`, `/link`, повтор `update_id`, виды
// апдейтов, которых беседа не читает, — тесты пакета `dmg-ui`; очередь и
// подмена dev — `update-dispatcher.test.ts`.

const GUEST_TG = 1001;
const OTHER_TG = 1002;
const ANDREY_TG = 1003; // студент потока 2
const NEWCOMER_TG = 424_242;

const HUB_TITLE = `🏫 ${TEST_SCHOOL.name}`;
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';
const MAIN_MENU = '↩️ Главное меню';
const REVIEWS = '💬 Отзывы';
const CHOOSE = 'Выбери вариант.';
/** Текст проекта на кнопку ушедшего экрана `dmg-ui` (замена текстов беседы). */
const STALE_BUTTON =
  'Эта кнопка устарела. Набери /start — откроется главное меню.';

/** Записи лога о сбоях и отказах: `info` беседы («экран открыт по ссылке») — не сбой. */
const problemsOf = (world: BotWorld) =>
  world.logger.records.filter((r) => r.level === 'warn' || r.level === 'error');

/** `/start` и «🏫 Школа» меню беседы; возвращает меню до нажатия (беседа правит его в хаб). */
async function enterSchool(person: BotPerson): Promise<BotChatLine> {
  await person.say('/start');
  const menu = person.last();
  await person.tap(buttonData(menu, '🏫 Школа'), menu.message_id);
  return menu;
}

/** Сообщение чата с `message_id`. */
const lineOf = (person: BotPerson, messageId: number) =>
  person.lines().find((line) => line.message_id === messageId);

describe('/start: новый человек', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('entry-newcomer');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** `/start` человека, которого нет в мире: имя и ник приходят из Telegram. */
  const rawStart = (update_id: number) => ({
    update_id,
    message: {
      message_id: 1,
      date: 1_700_000_000,
      chat: { id: NEWCOMER_TG, type: 'private' },
      from: {
        id: NEWCOMER_TG,
        is_bot: false,
        first_name: 'Анна',
        username: 'anna_u7',
      },
      text: '/start',
      entities: [{ type: 'bot_command', offset: 0, length: 6 }],
    },
  });

  test('регистрирует гостя с именем и ником, показывает меню беседы; сбоев и данных человека в логе нет', async () => {
    await world.receive(rawStart(9001));

    const view = (await world.app.userByTelegramId(NEWCOMER_TG)).user.view();
    expect(view.roles).toEqual(['GUEST']);
    expect(view.name).toBe('Анна');
    expect(view.nick).toBe('anna_u7');
    const newcomer = world.person(NEWCOMER_TG);
    expect(newcomer.last().text).toContain('👋 Привет, Анна!');
    expect(newcomer.last().text).toContain(MENU_HINT);
    expect(problemsOf(world)).toEqual([]);
    expect(JSON.stringify(world.logger.records)).not.toContain(
      String(NEWCOMER_TG),
    );
  });
});

describe('команды и текст без экрана', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('entry-commands');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('/study <текст> — «Моя учёба»: аргументы команды не делают её чужой', async () => {
    const andrey = world.person(ANDREY_TG);

    await andrey.say('/study что-нибудь');

    expect(andrey.last().text).toContain('Моя учёба');
  });

  test('текст без живого экрана — меню беседы', async () => {
    const guest = world.person(GUEST_TG);

    await guest.say('привет');

    expect(guest.last().text).toContain(MENU_HINT);
  });
});

describe('перезапуск посреди экрана школы', () => {
  let world: BotWorld;
  let guest: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('entry-restart');
    guest = world.person(GUEST_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«💬 Отзывы» правит то же сообщение, текст — беседе', async () => {
    await enterSchool(guest);
    const hub = guest.last();
    const edited = lineOf(guest, hub.message_id)?.edits ?? 0;
    world = await world.restart();
    guest = world.person(GUEST_TG);

    await guest.tap(buttonData(hub, REVIEWS), hub.message_id);
    expect(lineOf(guest, hub.message_id)?.edits).toBe(edited + 1);
    expect(guest.last().message_id).toBe(hub.message_id);

    await guest.say('привет');
    expect(guest.last().text).toBe(CHOOSE);
  });
});

describe('чужие и закрытые кнопки беседы', () => {
  let world: BotWorld;
  let guest: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('entry-foreign-buttons');
    guest = world.person(GUEST_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('ссылка закрытого хаба после «↩️ Главное меню» — «кнопка устарела» с подсказкой /start, меню живо', async () => {
    await enterSchool(guest);
    const hub = guest.last();
    await guest.press(MAIN_MENU);
    const menu = guest.last();

    await guest.tap(buttonData(hub, REVIEWS), hub.message_id);

    expect(world.lastAnswer()).toBe(STALE_BUTTON);
    expect(guest.last()).toEqual(menu);
    expect(guest.last().text).toContain(MENU_HINT);
    expect(guest.last().keyboard.flat()).not.toEqual([]);
  });

  test('ссылка беседы другого собеседника в моём чате — «кнопка устарела», хаб другого не открыт', async () => {
    const other = world.person(OTHER_TG);
    await enterSchool(other);
    const foreign = buttonData(other.last(), REVIEWS);
    await enterSchool(guest);
    const before = { mine: guest.lines(), others: other.lines() };

    await guest.tap(foreign, guest.last().message_id);

    expect(world.lastAnswer()).toBe(STALE_BUTTON);
    expect(guest.lines()).toEqual(before.mine);
    expect(other.lines()).toEqual(before.others);
  });
});

describe('лог без данных', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('entry-log');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('вход, экран, выход и закрытая кнопка: ни telegramId, ни текстов, ни callback_data', async () => {
    const guest = world.person(GUEST_TG);
    await enterSchool(guest);
    const hub = guest.last();
    await guest.press(MAIN_MENU);
    await guest.tap(buttonData(hub, REVIEWS), hub.message_id);

    const dump = JSON.stringify(world.logger.records);
    expect(dump).not.toContain(String(GUEST_TG));
    expect(dump).not.toContain(HUB_TITLE);
    expect(dump).not.toContain('Главное меню');
    expect(dump).not.toContain(buttonData(hub, REVIEWS));
  });
});
