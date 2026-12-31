import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_FILES, TEST_SCHOOL } from '@o-scl/assembly';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Вход в бота на боевой сборке (grammy, подставной Telegram, мир
// `core-education`):
// - П: первый `/start` нового человека — регистрация гостя и меню;
//   первый текст без экрана — меню; команда `/study` с аргументами — хаб;
// - С: перезапуск посреди экрана — кнопка прежнего сообщения правит его же;
// - Н: тексты проекта вместо текстов беседы (`closed`, `unknownRef` в
//   `OPEN_SCHOOL_BOT_TEXTS`); лог всей сборки без данных человека;
// - О: файл участников пропал при работающем боте — молчание, а не человек без
//   ролей; файл вернули — без перезапуска всё как было.
// Граница: тексты — снимки; разбор команд (регистр, `@бот`, параметр
// `/start`), `/help`, `/cancel`, `/back`, `/link`, повтор `update_id`, виды
// апдейтов, которых беседа не читает, — тесты пакета `dmg-ui`; очередь и
// подмена dev — `update-dispatcher.test.ts`.

const GUEST_TG = 1001;
const NEWCOMER_TG = 424_242;

const HUB_TITLE = `🏫 ${TEST_SCHOOL.name}`;
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';
const MAIN_MENU = '↩️ Главное меню';
const REVIEWS = '💬 Отзывы';
const NO_TEXT =
  'Сейчас я не жду текста, поэтому сообщение не принято — его никто не прочтёт. Выбери кнопку выше.';
/** Текст проекта на кнопку ушедшего экрана `dmg-ui` (замена текстов беседы). */
const STALE_BUTTON = 'Кнопка устарела.';

/** Записи лога о сбоях и отказах: `info` беседы («экран открыт по ссылке») — не сбой. */
const problemsOf = (world: SchoolWorld) =>
  world.core.logs.filter((r) => r.level === 'warn' || r.level === 'error');

/** `/start` и «🏫 Школа» меню беседы; возвращает меню до нажатия (беседа правит его в хаб). */
async function enterSchool(person: SchoolPerson): Promise<BotChatLine> {
  await person.say('/start');
  const menu = person.last();
  await person.press('🏫 Школа');
  return menu;
}

/** Сообщение чата с `message_id`. */
const lineOf = (person: SchoolPerson, messageId: number) =>
  person.lines().find((line) => line.message_id === messageId);

describe('/start: новый человек', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-newcomer', {
      guests: { newcomer: { telegram: NEWCOMER_TG, name: 'Анна' } },
    });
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

  test('регистрирует гостя с именем и ником, личка открыта, показывает меню беседы; сбоев и данных человека в логе нет', async () => {
    await world.receive(rawStart(9001));

    const account = await world.core.app.accountOf(NEWCOMER_TG);
    expect(account?.directChannel).toBe('open');
    expect(account?.name).toBe('Анна');
    expect(account?.nick).toBe('anna_u7');
    const newcomer = world.person('newcomer');
    expect(newcomer.last().text).toContain('👋 Привет, Анна!');
    expect(newcomer.last().text).toContain(MENU_HINT);
    expect(problemsOf(world)).toEqual([]);
    expect(JSON.stringify(world.core.logs)).not.toContain(String(NEWCOMER_TG));
  });
});

describe('команды и текст без экрана', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-commands');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('/study <текст> — «Моя учёба»: аргументы команды не делают её чужой', async () => {
    const andrey = world.person('andrey');

    await andrey.say('/study что-нибудь');

    expect(andrey.last().text).toContain('Моя учёба');
  });

  test('текст без живого экрана — меню беседы', async () => {
    const guest = world.person('guest');

    await guest.say('привет');

    expect(guest.last().text).toContain(MENU_HINT);
  });
});

describe('перезапуск посреди экрана школы', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-restart', { rounds: true });
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«💬 Отзывы» правит то же сообщение; на текст — отдельный ответ, экран на месте', async () => {
    await enterSchool(guest);
    const hub = guest.last();
    const edited = lineOf(guest, hub.message_id)?.edits ?? 0;
    await world.restart();

    await guest.press(REVIEWS);
    expect(lineOf(guest, hub.message_id)?.edits).toBe(edited + 1);
    expect(guest.last().message_id).toBe(hub.message_id);

    await guest.say('привет');
    expect(guest.last().text).toBe(NO_TEXT);
    expect(guest.place().message_id).toBe(hub.message_id);
    expect(guest.place().text).toContain('Отзывы о школе · 1/2');
  });
});

describe('чужие и закрытые кнопки беседы', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-foreign-buttons');
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('ссылка закрытого хаба после «↩️ Главное меню» — «Кнопка устарела.», меню живо', async () => {
    await enterSchool(guest);
    const hub = guest.last();
    await guest.press(MAIN_MENU);
    const menu = guest.last();

    const answer = await OpenSchoolWorld.tap(
      world,
      guest,
      OpenSchoolWorld.buttonData(hub, REVIEWS),
      hub.message_id,
    );

    expect(answer).toBe(STALE_BUTTON);
    expect(guest.last()).toEqual(menu);
    expect(guest.last().text).toContain(MENU_HINT);
    expect(guest.last().keyboard.flat()).not.toEqual([]);
  });

  test('ссылка беседы другого собеседника в моём чате — «кнопка устарела», хаб другого не открыт', async () => {
    const other = world.person('candidate');
    await enterSchool(other);
    const foreign = OpenSchoolWorld.buttonData(other.last(), REVIEWS);
    await enterSchool(guest);
    const before = { mine: guest.lines(), others: other.lines() };

    const answer = await OpenSchoolWorld.tap(
      world,
      guest,
      foreign,
      guest.last().message_id,
    );

    expect(answer).toBe(STALE_BUTTON);
    expect(guest.lines()).toEqual(before.mine);
    expect(other.lines()).toEqual(before.others);
  });
});

describe('лог без данных', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-log');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('вход, экран, выход и закрытая кнопка: ни telegramId, ни текстов, ни callback_data', async () => {
    const guest = world.person('guest');
    await enterSchool(guest);
    const hub = guest.last();
    await guest.press(MAIN_MENU);
    const closed = OpenSchoolWorld.buttonData(hub, REVIEWS);
    await OpenSchoolWorld.tap(world, guest, closed, hub.message_id);

    const dump = JSON.stringify(world.core.logs);
    expect(dump).not.toContain(String(GUEST_TG));
    expect(dump).not.toContain(HUB_TITLE);
    expect(dump).not.toContain('Главное меню');
    expect(dump).not.toContain(closed);
  });
});

describe('файл участников пропал при работающем боте', () => {
  const AUTHOR_TG = 1006;
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('entry-members-lost', {
      guests: { newcomer: { telegram: NEWCOMER_TG, name: 'Анна' } },
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('бот молчит и пишет ошибки, файл не заводит; вернули файл — автор прежний, новичок получает меню', async () => {
    const { app } = world.core;
    const author = world.person('author');
    const newcomer = world.person('newcomer');
    const file = join(app.fixtures.dbDir, DATA_FILES.member);
    await author.say('/start');
    const menu = author.lines();
    const saved = await readFile(file, 'utf8');
    await rename(file, `${file}.lost`);

    await OpenSchoolWorld.tap(
      world,
      author,
      OpenSchoolWorld.buttonData(author.last(), '🏫 Школа'),
      author.last().message_id,
    );
    await author.say('/start');
    await newcomer.say('/start');

    expect(author.lines()).toEqual(menu);
    expect(newcomer.lines()).toEqual([]);
    expect(problemsOf(world).map((r) => r.level)).toContain('error');
    await expect(app.userByTelegramId(AUTHOR_TG)).rejects.toThrow(
      'member.getMember',
    );
    expect(existsSync(file)).toBe(false);

    await rename(`${file}.lost`, file);
    expect(await readFile(file, 'utf8')).toBe(saved);
    expect((await app.userByTelegramId(AUTHOR_TG)).user.isAuthor()).toBe(true);
    await author.say('/start');
    await newcomer.say('/start');

    expect(author.last().text).toContain(MENU_HINT);
    expect(author.lines()).toHaveLength(menu.length + 1);
    expect(newcomer.last().text).toContain(MENU_HINT);
  });
});
