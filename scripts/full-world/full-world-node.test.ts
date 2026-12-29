import { expect, test } from 'bun:test';
import type { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import type { FullWorld } from './full-world';
import { FullWorldNode } from './full-world-node';
import type { TelegramStandIn } from './telegram-stand-in';

test('бот погашен посреди действия — оседание не ждёт его вечно', async () => {
  const bot = { isRunning: true, tail: () => '' };
  const queue: unknown[] = [];
  const telegram = {
    push: (updates: unknown[]) => queue.push(...updates),
    get pending() {
      return queue.length;
    },
  };
  const node = new FullWorldNode(
    { bot } as unknown as FullWorld,
    telegram as unknown as TelegramStandIn,
    { journal: [] } as unknown as MemoryBotApi,
    (update) => [update],
  );
  node.hints = [{ seen: () => false, ms: 50 }];
  // Апдейт первого действия бот взял, следующий пришёл уже без него
  const settled = node.settled();
  await node.receive({});
  bot.isRunning = false;
  const late = Bun.sleep(2000).then(() => 'ждёт');
  expect(await Promise.race([settled.catch(String), late])).toContain(
    'бот вышел',
  );
});
