import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { join } from 'node:path';
import { DATA_FILES, TEST_SCHOOL } from '@o-scl/assembly';
import { AcceptGroupJoinUcDef } from '@o-scl/domain/stream/contract';
import { MemoryUiObserver } from 'dmg-ui/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { BotShutdown } from '../src/infra/bot-shutdown';
import { OpenSchoolNode } from './helpers/open-school-node';
import { createTestApp, type TestApp } from './helpers/test-app';
import { WorldLogger } from './helpers/world-logger';

// Приём апдейтов целиком: grammy, `UpdateDispatcher` и `OpenSchoolBot`. Долгая
// обработка одного чата не держит ни другой чат, ни обработчик grammy; её
// конец ждёт `settled()`. `TelegramWorld.receive` ждёт конца сам, поэтому узел
// стоит здесь без мира.

const FIRST = 1001;
const SECOND = 1002;
/** Незнакомый боту человек. */
const NEWCOMER = 7_350_004_321;

describe('приём апдейтов бота', () => {
  let app: TestApp;
  let api: MemoryBotApi;
  let updates: TestUpdates;
  let node: OpenSchoolNode;
  let logger: WorldLogger;
  /** Отпускает удержанное: упавший тест не оставляет висящей обработки. */
  let release: () => void;

  /** Вернулся ли обработчик grammy, пока обработка удержана. */
  const returned = (work: Promise<void>): Promise<boolean> =>
    Promise.race([work.then(() => true), Bun.sleep(500).then(() => false)]);

  const sentTo = (chat: number) =>
    api.journal.filter(
      (call) => call.method === 'sendMessage' && call.params.chat_id === chat,
    ).length;

  /** Держит реакцию на вступление в группу студентов до `release`. */
  const holdJoins = () => {
    const gate = Promise.withResolvers<void>();
    const dispatch = app.apiApp.dispatchByName.bind(app.apiApp);
    release = gate.resolve;
    return spyOn(app.apiApp, 'dispatchByName').mockImplementation((async (
      ...args: Parameters<typeof dispatch>
    ) => {
      if (args[1].uc === AcceptGroupJoinUcDef.name) await gate.promise;
      return dispatch(...args);
    }) as typeof dispatch);
  };

  beforeEach(async () => {
    app = await createTestApp('open-school-bot-intake');
    api = new MemoryBotApi();
    updates = new TestUpdates();
    logger = new WorldLogger();
    release = () => {};
    let ids = 0;
    const next = () => String(++ids).padStart(5, '0');
    node = new OpenSchoolNode({
      app,
      ports: {
        telegram: api,
        observer: new MemoryUiObserver(),
        ids: { requestIds: () => `r-${next()}`, epochs: next },
      },
      logger,
      adminTelegramIds: [],
    });
    node.start();
  });

  afterEach(async () => {
    release();
    await node.settled();
    await node.close();
    await app.cleanup();
  });

  test('ответ одному висит — обработчик вернулся, другой чат получил ответ', async () => {
    release = api.holdOn('sendMessage');

    expect(await returned(node.receive(updates.text(FIRST, '/start')))).toBe(
      true,
    );
    await api.reached(() => sentTo(FIRST) === 1);
    expect(await returned(node.receive(updates.text(SECOND, '/start')))).toBe(
      true,
    );
    await api.reached(() => sentTo(SECOND) === 1);

    expect(node.pending).toBeGreaterThanOrEqual(1);
    release();
    await node.settled();
    expect(node.pending).toBe(0);
  });

  test('второе сообщение чата передано, пока первое висит; ответы — по порядку', async () => {
    release = api.holdOn('sendMessage');
    await returned(node.receive(updates.text(FIRST, '/start')));
    await api.reached(() => sentTo(FIRST) === 1);

    expect(await returned(node.receive(updates.text(FIRST, '/link')))).toBe(
      true,
    );
    expect(node.pending).toBe(2);
    expect(sentTo(FIRST)).toBe(1);

    release();
    await node.settled();
    expect(node.pending).toBe(0);
    expect(api.chat(FIRST).map((line) => line.text)).toEqual([
      expect.stringContaining('Привет, Гость'),
      expect.stringContaining('Ссылка на этот экран'),
    ]);
  });

  test('два сообщения незнакомого подряд — человек заведён один раз', async () => {
    await Promise.all([
      node.receive(updates.text(NEWCOMER, '/start')),
      node.receive(updates.text(NEWCOMER, '/start')),
    ]);
    await node.settled();

    const users: { readonly telegramId?: number }[] = await Bun.file(
      join(app.fixtures.dbDir, DATA_FILES.user),
    ).json();
    expect(users.filter((one) => one.telegramId === NEWCOMER)).toHaveLength(1);
  });

  test('settled ждёт событие группы студентов', async () => {
    const dispatched = holdJoins();
    let settled = false;

    expect(
      await returned(
        node.receive(updates.joined(TEST_SCHOOL.studentGroup.id, FIRST, FIRST)),
      ),
    ).toBe(true);
    const wait = node.settled().then(() => {
      settled = true;
    });
    await Bun.sleep(20);

    expect(dispatched.mock.calls.map(([, command]) => command.uc)).toContain(
      AcceptGroupJoinUcDef.name,
    );
    expect(settled).toBe(false);
    expect(node.pending).toBe(1);

    release();
    await wait;
    expect(node.pending).toBe(0);
  });

  test('остановка ждёт и апдейт, стоящий за отсеянным в очереди чата', async () => {
    const group = TEST_SCHOOL.studentGroup.id;
    const exits: number[] = [];
    // Первый: отклонение заявки незнакомого висит в Telegram, потом — отсев
    const releaseFirst = api.holdOn('declineChatJoinRequest');
    holdJoins();
    const first = node.receive(updates.joinRequest(group, NEWCOMER));
    const second = node.receive(updates.joined(group, FIRST, FIRST));
    await api.reached((journal) =>
      journal.some((call) => call.method === 'declineChatJoinRequest'),
    );
    const accepted = node.pending;

    // Приём закрыт, а очередь чата занята: так вебхук отвечает 500 через 10 с
    const stopped = new BotShutdown({
      intake: async () => {},
      agent: { stop: () => {} },
      app: {
        stop: async () => {},
        unsubscribe: async () => {},
        settled: async () => {},
      },
      updates: node,
      bot: node,
      logger,
      exit: (code) => exits.push(code),
      now: () => performance.now(),
      deadlineMs: 5_000,
    }).signal('SIGTERM');
    await Bun.sleep(0);
    releaseFirst();
    await Promise.all([first, second]);
    await Bun.sleep(20);

    expect(exits).toEqual([]);
    expect(node.pending).toBe(1);
    expect(accepted).toBe(2);

    release();
    await stopped;
    expect(exits).toEqual([0]);
    expect(node.pending).toBe(0);
  });

  test('обработка дольше секунды — в чат уходит «печатает…»', async () => {
    release = api.holdOn('sendMessage');
    await returned(node.receive(updates.text(FIRST, '/start')));
    await Bun.sleep(1_100);

    expect(
      api.journal.filter((call) => call.method === 'sendChatAction'),
    ).toEqual([
      {
        method: 'sendChatAction',
        params: { chat_id: FIRST, action: 'typing' },
      },
    ]);
  });
});
