import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { MemoryLogger } from 'dmg-core/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';

// Группа сообщества на сборке `OpenSchoolBot`: бот в ней ничего не делает —
// ни ролей, ни записей, ни сообщений. Роли по фикстурам мира: 1001 GUEST,
// 1002 SUBSCRIBER (роль остаётся в данных, но сигнал её не меняет).

/** id бота в апдейтах `TestUpdates.botAdded/botRemoved` (`TEST_UPDATES.botId`). */
const BOT = 7_350_007_777;
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';
const COMMUNITY = TEST_SCHOOL.communityGroup.id;
const GUEST = 1001;
const SUBSCRIBER = 1002;

describe('OpenSchoolBot: группа сообщества', () => {
  let app: TestApp;
  let updates: TestUpdates;
  let api: MemoryBotApi;
  let bot: OpenSchoolBot;

  const viewOf = async (telegramId: number) => {
    const account = await app.accountOf(telegramId);
    if (account === undefined) throw new Error('нет пользователя');
    return account;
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
      botAdminUuid: BOT_ADMIN_UUID,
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
  ])('%s — роли и версия записи те же, бот молчит', async (_, make) => {
    const before = [await viewOf(GUEST), await viewOf(SUBSCRIBER)];

    await bot.receive(make(GUEST));
    await bot.receive(make(SUBSCRIBER));
    await bot.settled();

    expect([await viewOf(GUEST), await viewOf(SUBSCRIBER)]).toEqual(before);
    expect(api.journal.filter((call) => call.method === 'sendMessage')).toEqual(
      [],
    );
  });
});
