import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DATA_FILES, TEST_SCHOOL } from '@o-scl/assembly';
import { MemoryLogger } from 'dmg-core/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';

// Группа сообщества на сборке `OpenSchoolBot`: бот в ней ничего не делает —
// ни записей, ни сообщений. Люди мира — 1001 и 1002: оба известны боту.

/** id бота в апдейтах `TestUpdates.botAdded/botRemoved` (`TEST_UPDATES.botId`). */
const BOT = 7_350_007_777;
const COMMUNITY = TEST_SCHOOL.communityGroup.id;
const GUEST = 1001;
const CANDIDATE = 1002;

describe('OpenSchoolBot: группа сообщества', () => {
  let app: TestApp;
  let updates: TestUpdates;
  let api: MemoryBotApi;
  let bot: OpenSchoolBot;

  /** Записи людей и участников с диска — с версиями: лишняя запись видна. */
  const recordsNow = async () => {
    const read = (file: string) =>
      Bun.file(join(app.fixtures.dbDir, file)).text();
    return {
      users: await read(DATA_FILES.user),
      members: await read(DATA_FILES.member),
    };
  };

  beforeEach(async () => {
    app = await createTestApp('open-school-community-silence');
    updates = new TestUpdates();
    api = new MemoryBotApi();
    bot = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api,
      bot: BOT,
      store: new FileConversationStore(
        join(app.fixtures.dbDir, 'conversations', 'open-school-bot'),
      ),
      logger: new MemoryLogger(),
    });
    bot.start();
  });

  afterEach(async () => {
    await bot.close();
    await app.cleanup();
  });

  test.each([
    ['вступил', (user: number) => updates.joined(COMMUNITY, user, user)],
    ['вышел', (user: number) => updates.left(COMMUNITY, user, user)],
    ['бота добавили', (user: number) => updates.botAdded(COMMUNITY, user)],
    [
      'заявка на вступление',
      (user: number) => updates.joinRequest(COMMUNITY, user),
    ],
  ])('%s — записи человека и участника те же, бот молчит', async (_, make) => {
    // Оба — люди мира: иначе сравнение ничего бы не держало.
    await app.userByTelegramId(GUEST);
    await app.userByTelegramId(CANDIDATE);
    const before = await recordsNow();

    await bot.receive(make(GUEST));
    await bot.receive(make(CANDIDATE));
    await bot.settled();

    expect(await recordsNow()).toEqual(before);
    expect(api.journal.filter((call) => call.method === 'sendMessage')).toEqual(
      [],
    );
  });
});
