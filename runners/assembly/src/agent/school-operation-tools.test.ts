import { describe, expect, test } from 'bun:test';
import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import { GuestCaller } from 'dmg-core';
import { testTrace } from 'dmg-core/testing';
import { SchoolOperationTools } from './school-operation-tools';

// Настоящую операцию и тело запроса держит `open-school-app.agent.test.ts`;
// здесь — глубина и отказ, которых семь чтений сами не дают.

const calling = (tool: string, value?: unknown) =>
  new SchoolOperationTools({
    app: OpenSchoolAppDef,
    manifest: OpenSchoolAgentManifest,
    api: () => ({ dispatchByName: async () => ({ ok: true, value }) }) as never,
  }).call({
    tool,
    input: { userIds: [] },
    caller: new GuestCaller(),
    trace: testTrace(),
    timeZone: 'Asia/Oral',
    signal: new AbortController().signal,
  });

describe('SchoolOperationTools', () => {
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

  test('отказ — словами, как есть', async () => {
    expect(await calling('user__forget')).toEqual({
      text: 'Такого инструмента нет.',
      refused: true,
    });
  });
});
