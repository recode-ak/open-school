import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { UserCaller } from 'dmg-core';
import { MemoryLogger, testTrace } from 'dmg-core/testing';
import type { BotApi } from 'dmg-ui/tg-bot';
import {
  type BotChatLine,
  MemoryBotApi,
  TestUpdates,
} from 'dmg-ui/tg-bot/testing';
import {
  DevPersonaBotApi,
  DevPersonaSwitch,
} from '../../tests/helpers/dev-persona';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';
import { OPEN_SCHOOL_BOT_RESERVED_COMMANDS } from './open-school-bot.const';

// Сборка `OpenSchoolBot` целиком на подставном порте Bot API и хранилище
// бесед в файлах: регистрация до приёма, беседа переживает пересборку,
// битый файл — новая беседа, dev-чат с персоной, лог без данных. Вход `start`
// беседы — главное меню; переход в «🏫 Школа» правит то же сообщение.

const BOT = 7350009000;
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';
const DEV_TG = 999_111;
const NEWCOMER = 424_242;
const KNOWN = 1001;
/** Приветствие меню новичка (имя из Telegram — «Тест») и строка «что здесь», общая для всех. */
const MENU_GREETING = '👋 Привет, Тест!';
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';

const fileOf = (dir: string, peer: string) =>
  join(dir, `${createHash('sha256').update(peer).digest('hex')}.json`);

describe('OpenSchoolBot: беседа в Telegram', () => {
  let app: TestApp;
  let dir: string;
  let logger: MemoryLogger;
  let updates: TestUpdates;
  let opened: { bot: OpenSchoolBot; closed: boolean }[];

  const assemble = (api: BotApi) => {
    let requests = 0;
    let epochs = 0;
    const bot = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api,
      bot: BOT,
      store: new FileConversationStore(dir),
      logger,
      botAdminUuid: BOT_ADMIN_UUID,
      requestIds: () => `r-${++requests}`,
      epochs: () => `e${String(++epochs).padStart(4, '0')}`,
    });
    const entry = { bot, closed: false };
    opened.push(entry);
    return {
      bot,
      close: async () => {
        entry.closed = true;
        await bot.close();
      },
    };
  };

  /** Подпись кнопки → её `callback_data` на сообщении. */
  const button = (line: BotChatLine, label: string) => {
    const found = line.keyboard
      .flat()
      .find((b) => b.text === label && 'callback_data' in b);
    if (found === undefined || !('callback_data' in found)) {
      throw new Error(`нет кнопки «${label}»`);
    }
    return found.callback_data;
  };

  const placeOf = (api: MemoryBotApi, chat: number): BotChatLine => {
    const line = api.chat(chat).at(-1);
    if (line === undefined) throw new Error('экрана в чате нет');
    return line;
  };

  beforeEach(async () => {
    app = await createTestApp('open-school-bot-story');
    dir = join(app.fixtures.dbDir, 'conversations', 'open-school-bot');
    logger = new MemoryLogger();
    updates = new TestUpdates();
    opened = [];
  });

  afterEach(async () => {
    for (const entry of opened) {
      if (!entry.closed) await entry.bot.close();
    }
    await app.cleanup();
  });

  test('незнакомый человек зарегистрирован до приёма: меню приходит в его чат', async () => {
    const api = new MemoryBotApi();
    const { bot } = assemble(api);

    await bot.receive(updates.text(NEWCOMER, '/start'));
    await bot.settled();

    const caller = await app.callers.resolveByTelegramId(NEWCOMER, testTrace());
    expect(caller).toBeInstanceOf(UserCaller);
    const sent = api.journal.filter((call) => call.method === 'sendMessage');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.params.chat_id).toBe(NEWCOMER);
    expect(placeOf(api, NEWCOMER).text).toContain(MENU_GREETING);
  });

  test('беседа после пересборки на тех же файлах: кнопка прежнего сообщения правит его же', async () => {
    const api = new MemoryBotApi();
    const first = assemble(api);
    await first.bot.receive(updates.text(KNOWN, '/start'));
    await first.bot.settled();
    const menu = placeOf(api, KNOWN);
    await first.close();

    const second = assemble(api);
    await second.bot.receive(
      updates.press(KNOWN, button(menu, '🏫 Школа'), menu.message_id),
    );
    await second.bot.settled();

    const edits = api.journal.filter(
      (call) => call.method === 'editMessageText',
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]?.params).toEqual(
      expect.objectContaining({ chat_id: KNOWN, message_id: menu.message_id }),
    );
    const answers = api.journal.filter(
      (call) => call.method === 'answerCallbackQuery',
    );
    expect(JSON.stringify(answers)).not.toContain('Экран уже закрыт.');
  });

  test('битый файл беседы: новая беседа, warn без error, файл снова валидный JSON', async () => {
    await mkdir(dir, { recursive: true });
    const file = fileOf(dir, String(KNOWN));
    await writeFile(file, '{ мусор, не json');
    const api = new MemoryBotApi();
    const { bot } = assemble(api);

    await bot.receive(updates.text(KNOWN, '/start'));
    await bot.settled();

    expect(placeOf(api, KNOWN).text).toContain(MENU_HINT);
    expect(logger.records.some((r) => r.level === 'warn')).toBe(true);
    expect(logger.records.filter((r) => r.level === 'error')).toEqual([]);
    const raw = await readFile(file, 'utf8');
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  test('апдейт dev-чата с персоной: ответ и правка — в dev-чате, беседа — по персоне', async () => {
    const sw = new DevPersonaSwitch(DEV_TG);
    const persona = sw.current.telegramId;
    const api = new MemoryBotApi();
    const { bot } = assemble(new DevPersonaBotApi(api, sw.redirects));

    await bot.receive(sw.substitute(updates.text(DEV_TG, '/start')));
    await bot.settled();

    const sent = api.journal.filter((call) => call.method === 'sendMessage');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.params.chat_id).toBe(DEV_TG);
    expect(await readFile(fileOf(dir, String(persona)), 'utf8')).toContain(
      '"version"',
    );
    expect(api.chat(persona)).toEqual([]);

    const menu = placeOf(api, DEV_TG);
    await bot.receive(
      sw.substitute(
        updates.press(DEV_TG, button(menu, '🏫 Школа'), menu.message_id),
      ),
    );
    await bot.settled();

    const edits = api.journal.filter(
      (call) => call.method === 'editMessageText',
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]?.params).toEqual(
      expect.objectContaining({ chat_id: DEV_TG, message_id: menu.message_id }),
    );
  });

  test('лог без данных: ни telegramId, ни имени, ни текста меню', async () => {
    const api = new MemoryBotApi();
    const { bot } = assemble(api);

    await bot.receive(updates.text(NEWCOMER, '/start'));
    await bot.settled();

    const dump = JSON.stringify(logger.records);
    expect(dump).not.toContain(String(NEWCOMER));
    expect(dump).not.toContain('Тест');
    expect(dump).not.toContain(MENU_GREETING);
    expect(dump).not.toContain(MENU_HINT);
  });

  // Меню команд: точки `menu` приложения, затем зарезервированные
  // команды беседы с описаниями проекта; область — личные чаты.
  test('publishMenu: один setMyCommands — start, study, tasks, cancel, help, link для личных чатов', async () => {
    const api = new MemoryBotApi();
    const { bot } = assemble(api);

    await bot.publishMenu();

    const calls = api.journal.filter((call) => call.method === 'setMyCommands');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.params).toEqual({
      commands: [
        ...['start', 'study', 'tasks'].map((command) => ({
          command,
          description: expect.any(String),
        })),
        ...Object.entries(OPEN_SCHOOL_BOT_RESERVED_COMMANDS).map(
          ([command, description]) => ({ command, description }),
        ),
      ],
      scope: { type: 'all_private_chats' },
    });
  });

  test('publishMenu: отказ и сбой порта не бросают; в лог — без текста ошибки (токен в адресе)', async () => {
    const TOKEN = '123456:AAH-secret_token';
    const api = new MemoryBotApi();
    const { bot } = assemble(api);
    api.failOn('setMyCommands', {
      error_code: 400,
      description: 'Bad Request',
    });
    await bot.publishMenu();
    api.throwNext(
      new TypeError(`https://api.telegram.org/bot${TOKEN}/setMyCommands`),
    );

    await bot.publishMenu();

    expect(logger.records.length).toBeGreaterThan(0);
    expect(JSON.stringify(logger.records)).not.toContain(TOKEN);
  });

  test('start: повтор не бросает; close снимает подписку уведомителя — start после него снова допустим', async () => {
    const { bot } = assemble(new MemoryBotApi());

    bot.start();
    expect(() => bot.start()).not.toThrow();
    await bot.close();

    expect(() => bot.start()).not.toThrow();
  });
});
