import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { TempDir } from 'dmg-core/testing';
import { SilentLogger } from '../testing/silent-logger';
import type {
  AgentBalance,
  AgentUsageDay,
  AgentWatchSpec,
  MoneyAmount,
} from './agent-usage.types';
import { AgentUsageFile } from './agent-usage-file';
import { AgentWatch } from './agent-watch';

const DAY = 24 * 3_600_000;
/** 1 января 2027, 12:00 школы (UTC+5). */
const LAUNCH = Date.UTC(2027, 0, 1, 7);

const money = (total: number, over: Partial<MoneyAmount> = {}) =>
  ({
    amounts: [{ currency: 'USD', total, ...over }],
    level: total < 2 ? 'low' : 'enough',
  }) as AgentBalance;
const low = (total: string) =>
  `💰 DeepSeek: осталось ${total}. Пополни, иначе агент перестанет отвечать.`;

describe('AgentWatch', () => {
  let tmp: TempDir;
  let logger: SilentLogger;
  let file: AgentUsageFile;
  let time: number;
  let balance: AgentBalance | undefined;
  let delivered: boolean;
  let sent: string[];

  const watchOf = (over: Partial<AgentWatchSpec> = {}) =>
    new AgentWatch({
      file,
      clock: () => time,
      zone: LocalZone.of('Asia/Oral'),
      logger,
      balance: { read: async () => balance },
      notify: async (text) => {
        sent.push(text);
        return delivered;
      },
      ...over,
    });
  const launched = (days: Record<string, AgentUsageDay> = {}) =>
    file.change((state) => {
      state.launchedAt = LAUNCH;
      state.days = days;
    });
  const dayOf = (over: Partial<AgentUsageDay>): AgentUsageDay => ({
    people: {},
    failures: 0,
    tokens: { hit: 0, miss: 0, output: 0 },
    usd: 0,
    ...over,
  });

  beforeEach(() => {
    tmp = TempDir.create('agent-watch-');
    logger = new SilentLogger();
    file = new AgentUsageFile(tmp.file('usage.json'), logger);
    time = LAUNCH;
    balance = money(9);
    delivered = true;
    sent = [];
  });
  afterEach(() => tmp.dispose());

  describe('баланс', () => {
    test('2,5 → 1,84 → 1,5 → 5 → 1,9 — два сообщения, перезапуск между ними не добавляет', async () => {
      for (const total of [2.5, 1.84, 1.5, 5, 1.9]) {
        balance = money(total);
        await watchOf().tick();
        file = new AgentUsageFile(tmp.file('usage.json'), logger);
      }
      expect(sent).toEqual([low('$1,84'), low('$1,90')]);
    });

    test('не дошло — повтор на следующей проверке, дошло — больше не шлём', async () => {
      balance = money(1);
      delivered = false;
      const watch = watchOf();
      await watch.tick();
      delivered = true;
      await watch.tick();
      await watch.tick();
      expect(sent).toHaveLength(2);
    });

    test('не прочитан — ни сообщения, ни снятой отметки', async () => {
      const watch = watchOf();
      balance = money(1);
      await watch.tick();
      balance = undefined;
      await watch.tick();
      balance = money(1);
      await watch.tick();
      expect(sent).toHaveLength(1);
    });

    const EMPTY: AgentBalance = { amounts: [], level: 'empty' };
    const gone =
      '💰 DeepSeek: деньги кончились, агент не отвечает. Пополни баланс.';
    test.each<[string, AgentBalance[], string[]]>([
      [
        'низкий, кончились, снова низкий — по сообщению',
        [
          money(2.5),
          money(1.84),
          EMPTY,
          EMPTY,
          money(1.5),
          money(5),
          money(1.9),
        ],
        [low('$1,84'), gone, low('$1,90')],
      ],
      ['сразу кончились — одно', [money(9), EMPTY, EMPTY, money(1.5)], [gone]],
      [
        'хватило на запросы и снова кончились — ещё раз',
        [EMPTY, money(1.5), { ...money(0.05), level: 'empty' }],
        [gone, gone],
      ],
    ])('%s', async (_, balances, texts) => {
      for (const next of balances) {
        balance = next;
        await watchOf().tick();
        file = new AgentUsageFile(tmp.file('usage.json'), logger);
      }
      expect(sent).toEqual(texts);
    });

    test('«кончились» не дошло — повтор, хотя о низком уже знают', async () => {
      const watch = watchOf();
      balance = money(1);
      await watch.tick();
      balance = EMPTY;
      delivered = false;
      await watch.tick();
      delivered = true;
      await watch.tick();
      await watch.tick();
      expect(sent).toEqual([low('$1,00'), gone, gone]);
    });

    test.each([
      [-0.05, '−$0,05'],
      [-0.001, '$0,00'],
    ])('ушёл в минус: %p — %s', async (total, words) => {
      balance = money(total);
      await watchOf().tick();
      expect(sent).toEqual([low(words)]);
    });

    test('юани и две валюты — своими знаками', async () => {
      balance = {
        amounts: [
          { currency: 'USD', total: 0 },
          { currency: 'CNY', total: 14.2 },
        ],
        level: 'low',
      };
      await watchOf().tick();
      expect(sent).toEqual([low('$0,00 и ¥14,20')]);
    });
  });

  describe('отчёт недели', () => {
    test('слова и числа: дни складываются, человек двух дней — один', async () => {
      await launched({
        '2027-01-01': dayOf({
          people: {
            a: { group: 'student', questions: 20, refusals: 2 },
            b: { group: 'guest', questions: 1, refusals: 0 },
            c: { group: 'mentor', questions: 30, refusals: 0 },
          },
          failures: 1,
          usd: 0.4,
        }),
        '2027-01-08': dayOf({
          people: {
            a: { group: 'student', questions: 5, refusals: 0 },
            d: { group: 'organizer', questions: 3, refusals: 0 },
            e: { group: 'moderator', questions: 2, refusals: 0 },
          },
          failures: 1,
          usd: 0.804,
        }),
      });
      time = LAUNCH + 7 * DAY;
      await watchOf().tick();
      expect(sent).toEqual([
        'Агент за неделю, 1–8 января: 61 вопрос от 5 человек: студенты 25, гости 1, менторы 30, организаторы 3, модераторы 2. Предел дня — 2 раза. Не ответил — 2. Расход — $1,20.',
      ]);
    });

    test('раньше 7 суток — нет; ровно 7 — да; не дошёл — повтор; дошёл — больше нет', async () => {
      await launched();
      const watch = watchOf();
      time = LAUNCH + 7 * DAY - 1;
      await watch.tick();
      expect(sent).toEqual([]);

      time += 1;
      delivered = false;
      await watch.tick();
      delivered = true;
      await watch.tick();
      await watch.tick();
      expect(sent).toHaveLength(2);
    });

    test('неделя через месяц и год — оба месяца, без года', async () => {
      await file.change((state) => {
        state.launchedAt = LAUNCH - 7 * DAY;
      });
      await watchOf().tick();
      expect(sent[0]).toStartWith('Агент за неделю, 25 декабря – 1 января: 0');
    });

    test('после отчёта дни старше недели удалены, до него — целы', async () => {
      await launched({ '2027-01-01': dayOf({}), '2027-01-02': dayOf({}) });
      const keys = () => file.read(({ days }) => Object.keys(days));
      const watch = watchOf();
      time = LAUNCH + 8 * DAY;
      delivered = false;
      await watch.tick();
      expect(await keys()).toHaveLength(2);

      delivered = true;
      await watch.tick();
      expect(await keys()).toEqual(['2027-01-02']);
      time += DAY;
      await watch.tick();
      expect(await keys()).toEqual([]);
    });

    test('сбой баланса отчёта не отменяет; в логе имя ошибки без текста', async () => {
      await launched();
      time = LAUNCH + 7 * DAY;
      await watchOf({
        balance: {
          read: async () => {
            throw new TypeError('тайное');
          },
        },
      }).tick();
      expect(sent).toHaveLength(1);
      expect(JSON.stringify(logger.records)).toContain('TypeError');
      expect(JSON.stringify(logger.records)).not.toContain('тайное');
    });
  });

  describe('жизненный цикл', () => {
    test('старт отмечает запуск один раз и проверяет сразу; stop ждёт settled', async () => {
      balance = money(1);
      const watch = watchOf();
      watch.start();
      watch.stop();
      await watch.settled();
      expect(sent).toHaveLength(1);

      time += DAY;
      const again = watchOf();
      again.start();
      again.stop();
      await again.settled();
      expect(await file.read((state) => state.launchedAt)).toBe(LAUNCH);
    });

    test('проверки не идут разом', async () => {
      balance = money(1);
      const watch = watchOf();
      await Promise.all([watch.tick(), watch.tick()]);
      expect(sent).toHaveLength(1);
    });

    test('каждый час — новая проверка, после stop — нет', async () => {
      let reads = 0;
      const watch = watchOf({
        everyMs: 10,
        balance: {
          read: async () => {
            reads++;
            return undefined;
          },
        },
      });
      watch.start();
      await Bun.sleep(60);
      watch.stop();
      await watch.settled();
      expect(reads).toBeGreaterThan(2);
      const stopped = reads;
      await Bun.sleep(40);
      expect(reads).toBe(stopped);
    });
  });
});
