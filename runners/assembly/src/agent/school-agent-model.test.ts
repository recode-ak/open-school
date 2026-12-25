import { describe, expect, test } from 'bun:test';
import type { AgentReply } from 'dmg-core/agent/app';
import { ScriptedAgentModel, type ScriptedReply } from 'dmg-core/testing';
import { ASKED_BY, requestOf } from './agent-request.fixture';
import type { AgentUsage } from './agent-usage';
import type { AgentAdmission } from './agent-usage.types';
import { SchoolAgentModel } from './school-agent-model';

const ID = '3f2b8c1a-9d4e-4f6a-8b7c-1234567890ab';
const signal = new AbortController().signal;
const QUESTION = requestOf({ role: 'user', text: 'Где я?' });
/** Продолжение того же вопроса: модель уже звала инструмент. */
const GOING = requestOf(
  { role: 'user', text: 'Где я?' },
  { role: 'agent', calls: [{ id: 'c1', tool: 'x', input: {} }] },
  { role: 'tools', results: [{ id: 'c1', text: 'данные' }] },
);

const answerTo = async (text: string) => {
  const inner = new ScriptedAgentModel({ kind: 'text', text });
  return new SchoolAgentModel(inner).reply(QUESTION, signal);
};
const cleaned = async (text: string) => {
  const reply = await answerTo(text);
  return reply.kind === 'text' ? reply.text : reply;
};

describe('SchoolAgentModel: чистка ответа', () => {
  test.each([
    ['Смотри https://evil.example/a?b=1.', 'Смотри ссылка убрана.'],
    ['Отзыв: «HTTP://Evil.ru/x»', 'Отзыв: «ссылка убрана»'],
    ['Пиши tg://resolve?domain=x сюда', 'Пиши ссылка убрана сюда'],
    ['Группа t.me/+AbC, вход открыт', 'Группа ссылка убрана, вход открыт'],
    ['Есть www.shop.kz и evil.com', 'Есть ссылка убрана и ссылка убрана'],
    ['Сайт школа.рф/вход', 'Сайт ссылка убрана'],
    [
      '[Открыть урок](https://a.kz/1) сейчас',
      'Открыть урок (ссылка убрана) сейчас',
    ],
    [
      '[Раз](https://a.kz) и [два](t.me/b)',
      'Раз (ссылка убрана) и два (ссылка убрана)',
    ],
    [
      'Адрес bit.ly/abc и a.info/ тут',
      'Адрес ссылка убрана и ссылка убрана тут',
    ],
    ['Иди на evil.app?x=1, evil.top#a', 'Иди на ссылка убрана, ссылка убрана'],
    [
      'Порт evil.link:8080/x и evil.pro:80.',
      'Порт ссылка убрана и ссылка убрана.',
    ],
    [
      'Адрес 10.0.0.1:8080 или 10.0.0.1/x',
      'Адрес ссылка убрана или ссылка убрана',
    ],
    ['Имя xn--e1afmkfd.xn--p1ai тут', 'Имя ссылка убрана тут'],
    ['Вход mail.ru@evil.com/x тут', 'Вход ссылка убрана тут'],
    [
      'Точки ..evil.com и .www.evil.zz',
      'Точки ..ссылка убрана и .ссылка убрана',
    ],
    ['Next.js/evil.com', 'Next.js/ссылка убрана'],
    [
      'Есть evil.xyz, evil.site, evil.icu',
      'Есть ссылка убрана, ссылка убрана, ссылка убрана',
    ],
    ['Есть a.ru', 'Есть ссылка убрана'],
    [`Склейка evil.c${ID}om/x`, 'Склейка ссылка убрана'],
    [`Урок https://a.kz/${ID}/b`, 'Урок ссылка убрана'],
  ])('%s', async (text, expected) => {
    expect(await cleaned(text)).toBe(expected);
  });

  test.each([
    'Шаг 3.2: Node.js и index.ts, дальше console.log(x).',
    'Прошла 12 шагов из 40. Последнее занятие — 3 мая, 18:30.',
    'Массив a[0](x), и/или т.е. так',
    'Node.js/Express, Node.js/Bun, index.ts/main.ts, main.cc, a.pl, fs.promises/readFile',
    'Socket.io, Socket.io/Redis, ASP.NET, ASP.NET/C#, Next.js. console.info(x)',
    'Версия 1.2.3, сборка 1.2.3.4, 12.05.2026/13.05.2026, 3.5/7',
    'Ник @maria.dev, почта vasya.petrov@mail.ru?',
    'Почта ivan.com@mail.ru.',
  ])('без ссылок — как есть: %s', async (text) => {
    expect(await cleaned(text)).toBe(text);
  });

  test.each([
    [`Запись ${ID} активна.`, 'Запись активна.'],
    [`Андрей (${ID}) в потоке 9`, 'Андрей в потоке 9'],
    [`Андрей (id: ${ID.toUpperCase()}), поток 9`, 'Андрей, поток 9'],
    [`Поток \`${ID}\`: идёт`, 'Поток: идёт'],
    [`Поток 9 — ${ID}, активен`, 'Поток 9, активен'],
    [`Поток 9, ${ID}, активен`, 'Поток 9, активен'],
    [`Поток 9 — (${ID})\nПоток 8`, 'Поток 9\nПоток 8'],
    [`Поток 9 — ${ID} активен`, 'Поток 9 — активен'],
  ])('код записи вырезан: %s', async (text, expected) => {
    expect(await cleaned(text)).toBe(expected);
  });

  test.each([ID, `(${ID}).`, 'https://evil.example', ' — '])(
    'после чистки ничего не осталось — неудача: %s',
    async (text) => {
      expect(await answerTo(text)).toEqual({ kind: 'failed', reason: 'empty' });
    },
  );

  test('длиннее сообщения Telegram — обрезан, знак пополам не режется', async () => {
    const fits = 'а'.repeat(4096);
    expect(await cleaned(fits)).toBe(fits);
    expect(await cleaned(`${fits}б`)).toBe(`${'а'.repeat(4095)}…`);
    expect(await cleaned(`${'а'.repeat(4094)}😀бв`)).toBe(
      `${'а'.repeat(4094)}…`,
    );
  });

  test('вызовы и неудача проходят как есть', async () => {
    const replies: AgentReply[] = [
      { kind: 'calls', calls: [{ id: ID, tool: 'x', input: ID }], carry: ID },
      { kind: 'failed', reason: 'http_402' },
    ];
    for (const reply of replies) {
      const model = new SchoolAgentModel(new ScriptedAgentModel(reply));
      expect(await model.reply(QUESTION, signal)).toEqual(reply);
    }
  });
});

describe('SchoolAgentModel: остановка', () => {
  test('новый вопрос — отказ без модели, начатый идёт дальше', async () => {
    const inner = new ScriptedAgentModel({ kind: 'text', text: 'Ответ' });
    const model = new SchoolAgentModel(inner);
    model.stop();

    expect(await model.reply(QUESTION, signal)).toEqual({
      kind: 'failed',
      reason: 'stopped',
    });
    expect(inner.requests).toHaveLength(0);
    expect(await model.reply(GOING, signal)).toEqual({
      kind: 'text',
      text: 'Ответ',
    });
  });
});

describe('SchoolAgentModel: счёт', () => {
  const setup = (
    replies: ScriptedReply[],
    admission: AgentAdmission = 'open',
  ) => {
    const journal: string[] = [];
    const inner = new ScriptedAgentModel(...replies);
    const usage: Pick<AgentUsage, 'ask' | 'failed'> = {
      ask: async (askedBy) => {
        journal.push(`вопрос ${askedBy === ASKED_BY}`);
        return admission;
      },
      failed: async () => {
        journal.push('неудача');
      },
    };
    const abort = new AbortController();
    const model = new SchoolAgentModel(inner, usage);
    const reply = (request = QUESTION) => model.reply(request, abort.signal);
    return { journal, inner, abort, model, reply };
  };
  const calls = (count: number): AgentReply => ({
    kind: 'calls',
    calls: Array.from({ length: count }, (_, n) => ({
      id: `c${n}`,
      tool: 'x',
      input: {},
    })),
    carry: { content: '' },
  });
  /** Запрос вопроса, в котором модель уже звала инструменты `times` раз. */
  const after = (times: number) =>
    requestOf(
      { role: 'user', text: 'Прошлый?' },
      { role: 'agent', text: 'Прошлый ответ' },
      { role: 'user', text: 'Где я?' },
      ...Array.from({ length: times }, () => [
        { role: 'agent' as const, calls: [{ id: 'c', tool: 'x', input: {} }] },
        { role: 'tools' as const, results: [{ id: 'c', text: 'да' }] },
      ]).flat(),
    );

  test('считается вопрос, а не обращение', async () => {
    const { journal, reply } = setup([calls(1), { kind: 'text', text: 'Да' }]);
    await reply();
    await reply(GOING);
    expect(journal).toEqual(['вопрос true']);
  });

  test('предел — текст, не распознан — неудача; модель не вызвана', async () => {
    const limit = setup([], 'limit');
    expect(await limit.reply()).toEqual({
      kind: 'text',
      text: 'На сегодня это всё: 20 вопросов в день. Завтра можно снова.',
    });
    expect(limit.journal).toEqual(['вопрос true']);

    const unknown = setup([], 'unknown');
    expect(await unknown.reply()).toEqual({
      kind: 'failed',
      reason: 'unknown_asker',
    });
    expect(unknown.journal).toEqual(['вопрос true', 'неудача']);
    expect([...limit.inner.requests, ...unknown.inner.requests]).toEqual([]);
  });

  test.each([
    ['отказ', { kind: 'failed', reason: 'http_402' }],
    ['пусто после чистки', { kind: 'text', text: ID }],
    ['вызовов нет', { kind: 'calls', calls: [] }],
  ] as [string, AgentReply][])('%s — одна неудача', async (_, given) => {
    const { journal, reply } = setup([given]);
    await reply();
    expect(journal).toEqual(['вопрос true', 'неудача']);
  });

  test('исключение модели — неудача, и само исключение дальше', async () => {
    const { journal, reply } = setup([
      () => {
        throw new TypeError('сломалась');
      },
    ]);
    await expect(reply()).rejects.toThrow('сломалась');
    expect(journal).toEqual(['вопрос true', 'неудача']);
  });

  test('срок вышел во время инструмента — неудача без обращения к модели', async () => {
    const { journal, reply, abort } = setup([calls(1)]);
    await reply();
    abort.abort();
    expect(journal).toEqual(['вопрос true', 'неудача']);
  });

  test('срок вышел, пока модель думала: её отказ второй неудачи не даёт', async () => {
    const { journal, reply, abort } = setup([
      () => {
        abort.abort();
        return { kind: 'failed', reason: 'aborted' };
      },
    ]);
    await reply();
    expect(journal).toEqual(['вопрос true', 'неудача']);
  });

  test('срок вышел, пока вопрос считали, — модель не вызвана', async () => {
    const { inner, reply, abort } = setup([]);
    const asked = reply();
    abort.abort();
    expect(await asked).toEqual({ kind: 'failed', reason: 'aborted' });
    expect(inner.requests).toEqual([]);
  });

  test('вызовы в 8-м обращении — неудача, в 7-м — нет', async () => {
    const { journal, reply } = setup([calls(1), calls(1)]);
    await reply(after(6));
    expect(journal).toEqual([]);
    await reply(after(7));
    expect(journal).toEqual(['неудача']);
  });

  test('вызовов больше 16 — первые 16, размышление цело', async () => {
    const { reply } = setup([calls(17), calls(16)]);
    expect(await reply()).toEqual(calls(16));
    expect(await reply(GOING)).toEqual(calls(16));
  });

  test('отказ после остановки не считается', async () => {
    const { journal, model, reply } = setup([]);
    model.stop();
    await reply();
    expect(journal).toEqual([]);
  });
});
