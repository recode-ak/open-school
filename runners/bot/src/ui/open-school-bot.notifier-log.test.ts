import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { MemoryLogger } from 'dmg-core/testing';
import type { UiObserver } from 'dmg-ui';
import { MemoryUiObserver } from 'dmg-ui/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { envelopeOf } from '../../tests/helpers/envelope-of';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { waitUntil } from '../../tests/helpers/wait-until';
import { FileConversationStore } from './file-conversation-store';
import { OpenSchoolBot } from './open-school-bot';
import type { OpenSchoolBotSource } from './open-school-bot.types';

// Дефект кода уведомления на сборке `OpenSchoolBot`: `UiNotifier`
// пишет его в лог сам, наблюдатель сборки второй строки не даёт. Дефект —
// событие `sessionReminder` без полей: вход действия уведомления (`inputFrom`)
// бросает `CodeDefect` до получателей, данных мира не нужно.
// Дефект экрана беседы без наблюдателя сборки — в лог (`LoggedUiObserver`):
// загрузка главного меню бросает, когда UC отдаёт выход не по контракту
// (двойник `apiApp`); бросок самого UC сервер UI отдаёт отказом, не дефектом.

const BOT = 7_350_007_777;
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';
/** Гость: «/start» открывает главное меню. */
const GUEST_TG = 1001;
/** UC, который читает загрузка главного меню (`frontend/home/logic/src/open-menu/home-menu.scode.ts:64`). */
const MENU_UC = 'listOwnStudents';

describe('OpenSchoolBot: дефекты уведомления и экрана беседы в логе', () => {
  let app: TestApp;
  let logger: MemoryLogger;
  let bot: OpenSchoolBot | undefined;

  const started = (
    observer?: UiObserver,
    source: OpenSchoolBotSource = app,
  ): void => {
    bot = new OpenSchoolBot({
      app: source,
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

  /** Приложение, чей `MENU_UC` отдаёт `ok(null)` вместо списка: загрузка меню бросает `TypeError`. */
  const brokenMenuUc = (): OpenSchoolBotSource => {
    const apiApp = Object.create(app.apiApp) as typeof app.apiApp;
    apiApp.dispatchByName = ((module, command, caller, trace) => {
      if (command.uc === MENU_UC)
        return Promise.resolve({ ok: true, value: null } as never);
      return app.apiApp.dispatchByName(module, command, caller, trace);
    }) as typeof apiApp.dispatchByName;
    return {
      apiApp,
      eventBus: app.eventBus,
      callers: app.callers,
      now: app.now,
      streamTopics: app.streamTopics,
    };
  };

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

    expect(errors().map((r) => r.message)).toEqual(['дефект кода уведомления']);
  });

  test('наблюдатель сборки видит запись defect уведомления', async () => {
    const observer = new MemoryUiObserver();
    started(observer);

    publishBroken();
    await waitUntil(() => observer.kinds().includes('defect'));

    expect(observer.kinds()).toEqual(['defect']);
  });

  test('без наблюдателя сборки дефект экрана беседы — строка error dmg-ui', async () => {
    started(undefined, brokenMenuUc());

    await bot?.receive(new TestUpdates().text(GUEST_TG, '/start'));
    await bot?.settled();

    expect(errors().map((r) => [r.source, r.message])).toEqual([
      ['dmg-ui', 'Экран homeMenu: загрузка: бросок TypeError'],
    ]);
  });
});
