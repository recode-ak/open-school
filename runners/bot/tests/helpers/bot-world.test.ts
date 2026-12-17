import { afterEach, describe, expect, test } from 'bun:test';
import { writeFile } from 'node:fs/promises';
import { EventDef } from 'dmg-core';
import type { EventEnvelope } from 'dmg-core/app';
import * as v from 'valibot';
import { BotWorld } from './bot-world';

// Покой мира без пауз: `settled()` ждёт реакции шины и беседы, `cleanup()` —
// реакции, пока каталог мира ещё на месте.

const Probe = EventDef.define('probe.world', {
  poked: {
    label: 'Тычок',
    description: 'Событие пробы мира',
    payload: v.object({}),
  },
});

const poke = (): EventEnvelope =>
  ({
    name: Probe.poked.name,
    payload: {},
    eventId: 'probe-1',
    occurredAt: 0,
    aggregateId: 'probe',
    cause: { kind: 'request', requestId: 'probe' },
    correlationId: 'probe',
  }) as EventEnvelope;

const CHAT = 4242;
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe('BotWorld: покой мира', () => {
  let world: BotWorld | undefined;

  afterEach(async () => {
    await world?.cleanup();
    world = undefined;
  });

  test('settled() ждёт отложенную реакцию шины, пишущую в Telegram', async () => {
    const w = await BotWorld.create('bot-world-settled');
    world = w;
    w.app.eventBus.subscribe(Probe.poked, async () => {
      await later(50);
      await w.api.sendMessage({ chat_id: CHAT, text: 'отложенное' });
    });

    w.app.eventBus.publish(poke());
    await w.settled();

    expect(w.api.chat(CHAT).map((l) => l.text)).toEqual(['отложенное']);
  });

  test('cleanup() ждёт реакции до удаления каталога мира', async () => {
    const w = await BotWorld.create('bot-world-cleanup');
    let failure: unknown;
    let wrote = false;
    w.app.eventBus.subscribe(Probe.poked, async () => {
      await later(30);
      try {
        await writeFile(`${w.dbDir}/probe.txt`, 'x');
        wrote = true;
      } catch (error) {
        failure = error;
      }
    });

    w.app.eventBus.publish(poke());
    await w.cleanup();

    expect(failure).toBeUndefined();
    expect(wrote).toBe(true);
  });
});
