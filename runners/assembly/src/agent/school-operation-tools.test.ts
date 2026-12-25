import { beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import { GuestCaller } from 'dmg-core';
import { testTrace } from 'dmg-core/testing';
import { SchoolOperationTools } from './school-operation-tools';

// Настоящую операцию и тело запроса держит `open-school-app.agent.test.ts`;
// здесь — глубина и отказ, которых чтения сами не дают, и объём описаний.

/** Входы, дошедшие до операций. */
let dispatched: unknown[];
beforeEach(() => {
  dispatched = [];
});

const calling = (
  tool: string,
  value?: unknown,
  input: unknown = { userIds: [] },
) =>
  new SchoolOperationTools({
    app: OpenSchoolAppDef,
    manifest: OpenSchoolAgentManifest,
    api: () =>
      ({
        dispatchByName: async (_module: string, called: unknown) => {
          dispatched.push(called);
          return { ok: true, value };
        },
      }) as never,
  }).call({
    tool,
    input,
    caller: new GuestCaller(),
    trace: testTrace(),
    timeZone: 'Asia/Oral',
    signal: new AbortController().signal,
  });

describe('SchoolOperationTools', () => {
  test('описания всех чтений — не больше 25 тысяч знаков: они едут в каждом обращении', () => {
    const tools = new SchoolOperationTools({
      app: OpenSchoolAppDef,
      manifest: OpenSchoolAgentManifest,
      api: () => ({}) as never,
    }).tools();
    expect(tools).toHaveLength(52);
    expect(JSON.stringify(tools).length).toBeLessThanOrEqual(25_000);
  });

  test('номер Telegram скрыт на любой глубине, остальное — как есть', async () => {
    const { text } = await calling('user__getUsersByIds', {
      users: [
        { name: 'Мария', telegramId: 1, near: [{ of: { telegramId: 2 } }] },
      ],
      unavailable: [],
    });
    expect(JSON.parse(text)).toEqual({
      users: [
        {
          name: 'Мария',
          telegramId: '[redacted]',
          near: [{ of: { telegramId: '[redacted]' } }],
        },
      ],
      unavailable: [],
    });
  });

  test('вход не по схеме — слова отказа, операция не вызвана', async () => {
    const { text, refused } = await calling('user__getUsersByIds', undefined, {
      userIds: 'Кто такая Мария?',
    });
    expect(refused).toBe(true);
    expect(text).toStartWith('Некорректные данные:\n- userIds:');
    expect(dispatched).toEqual([]);
  });

  test('операции — только разобранное по схеме', async () => {
    const value = { users: [], unavailable: [] };
    await calling('user__getUsersByIds', value, {
      userIds: [],
      question: 'Кто такая Мария?',
    });
    expect(dispatched).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [] } },
    ]);
  });

  test('операция вне паспорта — нет инструмента, полей её входа не видно', async () => {
    expect(await calling('stream__listStreams', undefined, {})).toEqual({
      text: 'Такого инструмента нет.',
      refused: true,
    });
  });

  test('отказ — словами, как есть', async () => {
    expect(await calling('user__forget')).toEqual({
      text: 'Такого инструмента нет.',
      refused: true,
    });
  });
});
