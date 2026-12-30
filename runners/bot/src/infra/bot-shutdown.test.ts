import { beforeEach, describe, expect, test } from 'bun:test';
import { MemoryLogger } from 'dmg-core/testing';
import { BotShutdown } from './bot-shutdown';
import type { BotShutdownSpec } from './bot-shutdown.types';

/** Срок, до которого шаги теста не доходят. */
const FAR_MS = 60_000;
const SHORT_MS = 40;

describe('BotShutdown', () => {
  let logger: MemoryLogger;
  let journal: string[];
  let time: number;

  const step = (name: string) => async () => {
    journal.push(name);
  };

  const application = (
    over: Partial<BotShutdownSpec['app']> = {},
  ): BotShutdownSpec['app'] => ({
    stop: step('задания'),
    unsubscribe: step('реакции'),
    settled: async () => {},
    ...over,
  });

  const shutdown = (
    over: Partial<Omit<BotShutdownSpec, 'updates'>> & {
      updates?: Partial<BotShutdownSpec['updates']>;
    } = {},
  ) =>
    new BotShutdown({
      intake: step('приём'),
      agent: { stop: () => journal.push('агент') },
      app: application(),
      bot: { close: step('беседы') },
      logger,
      exit: (code) => journal.push(`выход ${code}`),
      now: () => time,
      deadlineMs: FAR_MS,
      ...over,
      updates: {
        pending: 0,
        settled: step('начатое'),
        ...over.updates,
      },
    });

  /** Записи уровня одной строкой: сообщение и данные. */
  const logged = (level: string) =>
    logger.records
      .filter((one) => one.level === level)
      .map((one) => JSON.stringify(one))
      .join('\n');

  beforeEach(() => {
    logger = new MemoryLogger();
    journal = [];
    time = 1_000;
  });

  test('порядок: приём, вопросы агенту, задания, начатое, реакции, беседы, счёт агента, выход 0', async () => {
    await shutdown({
      app: application({ settled: step('счёт') }),
    }).signal('SIGTERM');

    expect(journal).toEqual([
      'приём',
      'агент',
      'задания',
      'начатое',
      'реакции',
      'беседы',
      'счёт',
      'выход 0',
    ]);
    expect(logged('warn')).toBe('');
    expect(logged('error')).toBe('');
  });

  test('приём ещё закрывается — остальное не начато', async () => {
    const closing = Promise.withResolvers<void>();
    const done = shutdown({ intake: () => closing.promise }).signal('SIGTERM');
    await Bun.sleep(0);
    expect(journal).toEqual([]);

    closing.resolve();
    await done;

    expect(journal).toEqual([
      'агент',
      'задания',
      'начатое',
      'реакции',
      'беседы',
      'выход 0',
    ]);
  });

  test('начатое дождались: беседы закрыты и выход — после него', async () => {
    const work = Promise.withResolvers<void>();
    const done = shutdown({ updates: { settled: () => work.promise } }).signal(
      'SIGTERM',
    );
    await Bun.sleep(0);
    expect(journal).toEqual(['приём', 'агент', 'задания']);

    work.resolve();
    await done;

    expect(journal).toEqual([
      'приём',
      'агент',
      'задания',
      'реакции',
      'беседы',
      'выход 0',
    ]);
  });

  test('реакция ещё идёт — беседы не закрыты и выхода нет', async () => {
    const reaction = Promise.withResolvers<void>();
    const done = shutdown({
      app: application({ unsubscribe: () => reaction.promise }),
    }).signal('SIGTERM');
    await Bun.sleep(0);
    expect(journal).toEqual(['приём', 'агент', 'задания', 'начатое']);

    reaction.resolve();
    await done;

    expect(journal).toEqual([
      'приём',
      'агент',
      'задания',
      'начатое',
      'беседы',
      'выход 0',
    ]);
  });

  test('реакция зависла — выход по общему сроку, в логе шаг «реакции»', async () => {
    await shutdown({
      deadlineMs: SHORT_MS,
      app: application({ unsubscribe: () => new Promise(() => {}) }),
    }).signal('SIGTERM');

    expect(journal).toEqual([
      'приём',
      'агент',
      'задания',
      'начатое',
      'выход 0',
    ]);
    expect(logged('warn')).toContain('шаг «реакции»');
  });

  test('начатое зависло — выход по сроку, в логе шаг и число брошенного', async () => {
    await shutdown({
      deadlineMs: SHORT_MS,
      updates: { pending: 3, settled: () => new Promise(() => {}) },
    }).signal('SIGTERM');

    expect(journal).toEqual(['приём', 'агент', 'задания', 'выход 0']);
    expect(logged('warn')).toContain('начатые обработки');
    expect(logged('warn')).toContain('брошено обработок: 3');
  });

  test('срок общий: шаги в сумме дольше срока обрывают остановку', async () => {
    const slow = (name: string) => async () => {
      await Bun.sleep(SHORT_MS * 0.7);
      journal.push(name);
    };
    await shutdown({
      deadlineMs: SHORT_MS,
      intake: slow('приём'),
      app: application({ stop: slow('задания') }),
    }).signal('SIGTERM');

    expect(journal).toEqual(['приём', 'агент', 'выход 0']);
  });

  test('сбой шага — в лог шаг и имя ошибки без её текста, следующие шаги идут', async () => {
    const TOKEN = '123456:AAH-secret_token';
    await shutdown({
      intake: async () => {
        throw new TypeError(`https://api.telegram.org/bot${TOKEN}/getUpdates`);
      },
    }).signal('SIGTERM');

    expect(journal).toEqual([
      'агент',
      'задания',
      'начатое',
      'реакции',
      'беседы',
      'выход 0',
    ]);
    expect(logged('error')).toContain('приём апдейтов');
    expect(logged('error')).toContain('TypeError');
    expect(JSON.stringify(logger.records)).not.toContain(TOKEN);
  });

  test('дубль сигнала раньше 2 с не мешает остановке', async () => {
    const work = Promise.withResolvers<void>();
    const one = shutdown({ updates: { settled: () => work.promise } });
    const done = one.signal('SIGINT');
    await Bun.sleep(0);
    time += 1_999;
    await one.signal('SIGINT');
    expect(journal).toEqual(['приём', 'агент', 'задания']);

    work.resolve();
    await done;

    expect(journal).toEqual([
      'приём',
      'агент',
      'задания',
      'реакции',
      'беседы',
      'выход 0',
    ]);
    expect(logged('warn')).toBe('');
  });

  test('повторный сигнал через 2 с — немедленный выход 1 с числом брошенного', async () => {
    const one = shutdown({
      updates: { pending: 2, settled: () => new Promise(() => {}) },
    });
    void one.signal('SIGINT');
    await Bun.sleep(0);
    time += 2_000;
    await one.signal('SIGINT');

    expect(journal).toEqual(['приём', 'агент', 'задания', 'выход 1']);
    expect(logged('warn')).toContain('брошено обработок: 2');
  });

  // INFO доходит администраторам в Telegram только от источника `main`.
  test('ход остановки в логе — от источника main: начало, дубль, сбой, конец', async () => {
    const closing = Promise.withResolvers<void>();
    const one = shutdown({ intake: () => closing.promise });
    const done = one.signal('SIGTERM');
    await one.signal('SIGINT');
    closing.reject(new TypeError('сеть'));
    await done;

    expect(
      logger.records.map(({ level, source, message }) => [
        level,
        source,
        message,
      ]),
    ).toEqual([
      ['info', 'main', 'Получен SIGTERM — остановка'],
      ['debug', 'main', 'Дубль SIGINT — остановка уже идёт'],
      ['error', 'main', 'Сбой остановки, шаг «приём апдейтов»'],
      ['info', 'main', 'Остановка завершена'],
    ]);
  });
});
