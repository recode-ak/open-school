import { describe, expect, test } from 'bun:test';
import type { AgentReply } from 'dmg-core/agent/app';
import { ScriptedAgentModel } from 'dmg-core/testing';
import { requestOf } from './agent-request.fixture';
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
    ['Адрес bit.example/abc тут', 'Адрес ссылка убрана тут'],
  ])('%s', async (text, expected) => {
    expect(await cleaned(text)).toBe(expected);
  });

  test.each([
    'Шаг 3.2: Node.js и index.ts, дальше console.log(x).',
    'Прошла 12 шагов из 40. Последнее занятие — 3 мая, 18:30.',
    'Массив a[0](x), и/или т.е. так',
  ])('без ссылок — как есть: %s', async (text) => {
    expect(await cleaned(text)).toBe(text);
  });

  test.each([
    [`Запись ${ID} активна.`, 'Запись активна.'],
    [`Андрей (${ID}) в потоке 9`, 'Андрей в потоке 9'],
    [`Андрей (id: ${ID.toUpperCase()}), поток 9`, 'Андрей, поток 9'],
    [`Поток \`${ID}\`: идёт`, 'Поток: идёт'],
  ])('код записи вырезан: %s', async (text, expected) => {
    expect(await cleaned(text)).toBe(expected);
  });

  test.each([ID, `(${ID}).`, 'https://evil.example', ' — '])(
    'после чистки ничего не осталось — неудача: %s',
    async (text) => {
      expect(await answerTo(text)).toEqual({ kind: 'failed', reason: 'empty' });
    },
  );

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
