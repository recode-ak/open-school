import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { MemoryLogger } from 'dmg-core/testing';
import type { UiObserver } from 'dmg-ui';
import { MemoryUiObserver } from 'dmg-ui/testing';
import { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import { envelopeOf } from '../../tests/helpers/envelope-of';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { waitUntil } from '../../tests/helpers/wait-until';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';

// Дефект кода уведомления на сборке `OpenSchoolBot`: `UiNotifier`
// пишет его в лог сам, наблюдатель сборки второй строки не даёт. Дефект —
// событие `sessionReminder` без полей: вход действия уведомления (`inputFrom`)
// бросает `CodeDefect` до получателей, данных мира не нужно.

const BOT = 7_350_007_777;
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';

describe('OpenSchoolBot: дефект кода уведомления в логе', () => {
  let app: TestApp;
  let logger: MemoryLogger;
  let bot: OpenSchoolBot | undefined;

  const started = (observer?: UiObserver): void => {
    bot = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api: new MemoryBotApi(),
      bot: BOT,
      store: new FileConversationStore(
        join(app.fixtures.dbDir, 'conversations', 'open-school-bot'),
      ),
      logger,
      botAdminUuid: BOT_ADMIN_UUID,
      ...(observer !== undefined ? { observer } : {}),
    });
    bot.start();
  };

  /** Событие без полей payload — мимо схемы, как его доставила бы шина с дефектом. */
  const publishBroken = (): void => {
    app.eventBus.publish(
      envelopeOf(StudentEvents.sessionReminder, {} as never, {
        eventId: crypto.randomUUID(),
      }),
    );
  };

  const errors = () => logger.records.filter((r) => r.level === 'error');

  beforeEach(async () => {
    app = await createTestApp('open-school-notifier-log');
    logger = new MemoryLogger();
  });

  afterEach(async () => {
    await bot?.close();
    bot = undefined;
    await app.cleanup();
  });

  test('без наблюдателя сборки — одна строка error', async () => {
    started();

    publishBroken();
    await waitUntil(() => errors().length > 0);
    // Вторая строка могла бы прийти позже первой: ждём оборот таймеров.
    await new Promise((r) => setTimeout(r, 50));

    expect(errors().map((r) => r.message)).toEqual(['дефект кода уведомления']);
  });

  test('наблюдатель сборки видит запись defect уведомления', async () => {
    const observer = new MemoryUiObserver();
    started(observer);

    publishBroken();
    await waitUntil(() => observer.kinds().includes('defect'));

    expect(observer.kinds()).toEqual(['defect']);
    expect(errors().map((r) => r.message)).toEqual(['дефект кода уведомления']);
  });
});
