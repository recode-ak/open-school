import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { ok } from 'dmg-core';
import { MemoryLogger } from 'dmg-core/testing';
import { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';

// Сборка группы студентов в `OpenSchoolBot`: группы школы не совпадают;
// запуск и остановка реакций группы студентов безопасны при повторе; порт тем
// потоков привязан к слоту приложения: вызов через слот доходит до бота.
// Сигналы и исключение — `streams-group.e2e.test.ts`, сообщения в тему —
// `streams-topic.e2e.test.ts`.

const BOT = 7_350_007_777;

describe('OpenSchoolBot: группа студентов', () => {
  let app: TestApp;
  let api: MemoryBotApi;
  let opened: OpenSchoolBot[];

  const assemble = (school = TEST_SCHOOL) => {
    const bot = new OpenSchoolBot({
      app,
      school,
      api,
      bot: BOT,
      store: new FileConversationStore(
        join(app.fixtures.dbDir, 'conversations', 'open-school-bot'),
      ),
      logger: new MemoryLogger(),
    });
    opened.push(bot);
    return bot;
  };

  beforeEach(async () => {
    app = await createTestApp('open-school-bot-student-group');
    api = new MemoryBotApi();
    opened = [];
  });

  afterEach(async () => {
    for (const bot of opened) await bot.close();
    await app.cleanup();
  });

  test('handle группы студентов совпал с группой сообщества — сборка бросает', () => {
    const school = {
      ...TEST_SCHOOL,
      studentGroup: {
        ...TEST_SCHOOL.studentGroup,
        id: TEST_SCHOOL.communityGroup.id,
      },
    };

    let thrown: unknown;
    try {
      assemble(school);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
  });

  test('школа с разными группами собирается', () => {
    expect(() => assemble()).not.toThrow();
  });

  test('порт тем привязан к слоту приложения: тема создаётся в группе студентов, а не отказом «тем нет»', async () => {
    assemble();

    const created = await app.streamTopics.create('Поток · 01.10.2026');

    expect(created).toEqual(ok(`${TEST_SCHOOL.studentGroup.id}:2`));
    expect(
      api.topics(TEST_SCHOOL.studentGroup.id).map((one) => one.name),
    ).toEqual(['Поток · 01.10.2026']);
  });

  test('повторный start не бросает (пакет бросил бы на повторном запуске реакций)', () => {
    const bot = assemble();

    bot.start();

    expect(() => bot.start()).not.toThrow();
  });

  test('close снимает реакции; start после close и повторный close не бросают', async () => {
    const bot = assemble();
    bot.start();

    await bot.close();

    expect(() => bot.start()).not.toThrow();
    await bot.close();
    await bot.close();
  });
});
