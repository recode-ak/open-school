import { describe, expect, test } from 'bun:test';
import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import { GuestCaller } from 'dmg-core';
import { testTrace } from 'dmg-core/testing';
import { SchoolOperationTools } from './school-operation-tools';

// Скрытие номера проверяют тела запросов: `agent-reads.e2e.test.ts` в боте.

const tools = new SchoolOperationTools({
  app: OpenSchoolAppDef,
  manifest: OpenSchoolAgentManifest,
  api: () => ({}) as never,
});

describe('SchoolOperationTools', () => {
  test('описания всех чтений — не больше 25 тысяч знаков: они едут в каждом обращении', () => {
    expect(tools.tools()).toHaveLength(55);
    expect(JSON.stringify(tools.tools()).length).toBeLessThanOrEqual(25_000);
  });

  test('отказ — словами, как есть', async () => {
    const answer = await tools.call({
      tool: 'user__forget',
      input: {},
      caller: new GuestCaller(),
      trace: testTrace(),
      timeZone: 'Asia/Oral',
      signal: new AbortController().signal,
    });
    expect(answer).toEqual({ text: 'Такого инструмента нет.', refused: true });
  });
});
