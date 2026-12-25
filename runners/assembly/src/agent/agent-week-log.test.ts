import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { chmod, mkdir, stat } from 'node:fs/promises';
import type { AgentReply } from 'dmg-core/agent/app';
import {
  ScriptedAgentModel,
  type ScriptedReply,
  TempDir,
} from 'dmg-core/testing';
import { SilentLogger } from '../testing/silent-logger';
import { ASKED_BY, requestOf } from './agent-request.fixture';
import { AgentWeekLog } from './agent-week-log';
import { REQUESTS_PER_QUESTION } from './school-agent-model';

/** Пятница, 12:00 UTC — вне пика. */
const START = Date.UTC(2026, 11, 25, 12);
const WEEK = 7 * 24 * 3_600_000;
const QUESTION = requestOf(
  { role: 'user', text: 'Прошлый?' },
  { role: 'agent', text: 'Прошлый ответ' },
  { role: 'user', text: 'Где я?' },
);
const CALLS = {
  kind: 'calls',
  calls: [
    { id: 'c1', tool: 'member__getMe', input: {} },
    { id: 'c2', tool: 'stream__getStream', input: { streamId: 's1' } },
  ],
  carry: 'размышление',
} as const satisfies AgentReply;
/** Продолжение: оба вызова исполнены, второй отказан. */
const GOING = requestOf(
  ...QUESTION.messages,
  { role: 'agent', calls: CALLS.calls, carry: CALLS.carry },
  {
    role: 'tools',
    results: [
      { id: 'c1', text: 'данные' },
      { id: 'c2', text: 'Нельзя.', refused: true },
    ],
  },
);
const said = (text: string): AgentReply => ({ kind: 'text', text });

describe('AgentWeekLog', () => {
  let tmp: TempDir;
  let dir: string;
  let path: string;
  let logger: SilentLogger;
  let time: number;

  const open = () => new AgentWeekLog({ path, clock: () => time, logger });
  const exists = () => Bun.file(path).exists();
  const lines = async () =>
    (await Bun.file(path).text())
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line));
  const errors = () => logger.records.filter(({ level }) => level === 'error');
  /** Вопрос с одним обращением — и конец его записи. */
  const ask = async (log: AgentWeekLog, reply: ScriptedReply = said('Да')) => {
    const model = log.over(new ScriptedAgentModel(reply));
    try {
      return await model.reply(QUESTION, new AbortController().signal);
    } finally {
      await log.settled();
    }
  };

  beforeEach(() => {
    tmp = TempDir.create('agent-week-log-');
    dir = tmp.file('agent-week');
    path = tmp.file('agent-week', 'questions.jsonl');
    logger = new SilentLogger();
    time = START;
  });
  afterEach(async () => {
    await chmod(dir, 0o700).catch(() => {});
    tmp.dispose();
  });

  test('вопрос с вызовами — одна строка: вызовы без текста ответов, длительность, токены, цена', async () => {
    const log = open();
    const { signal } = new AbortController();
    const model = log.over(
      new ScriptedAgentModel(
        () => {
          log.spent({ hit: 1000, miss: 2000, output: 100 }, signal);
          return CALLS;
        },
        () => {
          log.spent({ hit: 3000, miss: 0, output: 200 }, signal);
          time += 2500;
          return said('Ты на шаге 4.');
        },
      ),
    );
    expect(await model.reply(QUESTION, signal)).toEqual(CALLS);
    expect(await model.reply(GOING, signal)).toEqual(said('Ты на шаге 4.'));
    await log.settled();

    expect(await lines()).toEqual([
      {
        at: '2026-12-25T12:00:00.000Z',
        askedBy: ASKED_BY,
        question: 'Где я?',
        answer: 'Ты на шаге 4.',
        calls: [
          { tool: 'member__getMe', input: {}, refused: false, size: 6 },
          {
            tool: 'stream__getStream',
            input: { streamId: 's1' },
            refused: true,
            size: 7,
          },
        ],
        ms: 2500,
        tokens: { hit: 4000, miss: 2000, output: 300 },
        usd: expect.closeTo(0.000492, 9),
      },
    ]);
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect(errors()).toEqual([]);
  });

  test.each([
    ['отказ модели', { kind: 'failed', reason: 'http_402' }, 'http_402'],
    ['вызовов нет', { kind: 'calls', calls: [] }, 'no_calls'],
  ] as [string, AgentReply, string][])(
    '%s — код неудачи без ответа',
    async (_, reply, failure) => {
      expect(await ask(open(), reply)).toEqual(reply);
      const [line] = await lines();
      expect(line).toMatchObject({ question: 'Где я?', failure });
      expect(line).not.toHaveProperty('answer');
    },
  );

  test('исключение модели — error в записи, само исключение идёт дальше', async () => {
    const asked = ask(open(), () => {
      throw new TypeError('сломалась');
    });
    await expect(asked).rejects.toThrow('сломалась');
    expect(await lines()).toMatchObject([{ failure: 'error' }]);
  });

  test('вызовы в последнем обращении — limit; неисполненные — без итога', async () => {
    const log = open();
    const { signal } = new AbortController();
    const model = log.over(
      new ScriptedAgentModel(
        ...Array.from({ length: REQUESTS_PER_QUESTION }, () => CALLS),
      ),
    );
    await model.reply(QUESTION, signal);
    for (let n = 2; n < REQUESTS_PER_QUESTION; n++) {
      await model.reply(GOING, signal);
    }
    await log.settled();
    expect(await exists()).toBe(false);

    await model.reply(GOING, signal);
    await log.settled();
    const [line, ...rest] = await lines();
    expect(rest).toEqual([]);
    expect(line.failure).toBe('limit');
    expect(line.calls).toHaveLength(4);
    expect(line.calls[1]).toMatchObject({ refused: true });
    expect(line.calls[2]).toEqual({ tool: 'member__getMe', input: {} });
  });

  test('срок вышел во время операций и пока модель думала — по одной строке timeout', async () => {
    const log = open();
    const during = new AbortController();
    await log
      .over(new ScriptedAgentModel(CALLS))
      .reply(QUESTION, during.signal);
    during.abort();
    // Запоздавшее обращение того же вопроса вторую строку не заводит.
    await log
      .over(new ScriptedAgentModel(said('Поздно')))
      .reply(GOING, during.signal);
    await log.settled();
    expect(await lines()).toMatchObject([
      { failure: 'timeout', calls: [{ tool: 'member__getMe' }, {}] },
    ]);

    const thinking = new AbortController();
    const model = new ScriptedAgentModel(() => {
      thinking.abort();
      return { kind: 'failed', reason: 'aborted' };
    });
    await log.over(model).reply(QUESTION, thinking.signal);
    await log.settled();
    const all = await lines();
    expect(all).toHaveLength(2);
    expect(all[1].failure).toBe('timeout');
  });

  test('два вопроса разом — токены каждому свои', async () => {
    const log = open();
    const gate = Promise.withResolvers<void>();
    const asked = [1, 2].map((output) => {
      const { signal } = new AbortController();
      const model = new ScriptedAgentModel(async () => {
        await gate.promise;
        log.spent({ hit: 0, miss: 0, output }, signal);
        return said(`Ответ ${output}`);
      });
      return log.over(model).reply(QUESTION, signal);
    });
    gate.resolve();
    await Promise.all(asked);
    await log.settled();
    const all = await lines();
    expect(all.map(({ answer }) => answer).sort()).toEqual([
      'Ответ 1',
      'Ответ 2',
    ]);
    for (const { answer, tokens } of all) {
      expect(answer).toBe(`Ответ ${tokens.output}`);
    }
  });

  test('неделя — от первой строки, перезапуск её не продлевает', async () => {
    const log = open();
    await ask(log);
    time = START + WEEK - 1;
    await ask(log);
    await ask(open());
    expect(await lines()).toHaveLength(3);

    time = START + WEEK;
    await ask(log);
    expect(await ask(open(), said('Дальше'))).toEqual(said('Дальше'));
    expect(await lines()).toHaveLength(3);
    expect(errors()).toEqual([]);
  });

  test('записать нельзя — ответ прежний, error один на полосу и без вопроса', async () => {
    await mkdir(dir);
    await chmod(dir, 0o500);
    const log = open();
    expect(await ask(log)).toEqual(said('Да'));
    await ask(log);
    expect(errors()).toHaveLength(1);
    expect(JSON.stringify(errors())).toContain('EACCES');
    expect(JSON.stringify(errors())).not.toContain('Где я?');

    await chmod(dir, 0o700);
    await ask(log);
    expect(await lines()).toHaveLength(1);
    await chmod(path, 0o400);
    await ask(log);
    expect(errors()).toHaveLength(2);
  });

  test.each([
    ['не JSON', '{"at":"2026-'],
    ['без времени', '{"question":"Чужой"}'],
    ['время негодное', '{"at":"вчера"}'],
  ])('первая строка — %s: не пишем, файл цел', async (_, text) => {
    await Bun.write(path, `${text}\n`);
    expect(await ask(open())).toEqual(said('Да'));
    expect(await Bun.file(path).text()).toBe(`${text}\n`);
    expect(errors()).toHaveLength(1);
    expect(JSON.stringify(errors())).not.toContain('Чужой');
  });

  test('файл есть, но не читается — не пишем: начала недели не узнать', async () => {
    await ask(open());
    const before = (await stat(path)).size;
    await chmod(path, 0o200);
    await ask(open());
    expect((await stat(path)).size).toBe(before);
    expect(errors()).toHaveLength(1);
  });

  test('пустой файл — запись начинается', async () => {
    await Bun.write(path, '');
    await ask(open());
    expect(await lines()).toHaveLength(1);
  });

  test('ответ не ждёт записи', async () => {
    const log = open();
    const model = log.over(new ScriptedAgentModel(said('Да')));
    await model.reply(QUESTION, new AbortController().signal);
    expect(await exists()).toBe(false);
    await log.settled();
    expect(await exists()).toBe(true);
  });
});
