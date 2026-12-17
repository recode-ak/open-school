import { describe, expect, test } from 'bun:test';
import { EventDef } from 'dmg-core';
import { type EventEnvelope, InProcEventBus } from 'dmg-core/app';
import { MemoryLogger } from 'dmg-core/testing';
import * as v from 'valibot';
import { SettlingEventBus } from '../src/testing/settling-event-bus';

// Шина-обёртка мира тестов: ждёт доставку реакций без пауз, а ошибку
// обработчика, как боевая шина, пишет в лог и не бросает.

const Events = EventDef.define('test.thing', {
  happened: {
    label: 'Случилось',
    description: 'Тестовое событие',
    payload: v.object({}),
  },
  followed: {
    label: 'Следом',
    description: 'Событие из реакции',
    payload: v.object({}),
  },
});

const envelope = (name: string): EventEnvelope =>
  ({
    name,
    payload: {},
    eventId: `e-${name}`,
    occurredAt: 0,
    aggregateId: 'a-1',
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as EventEnvelope;

const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const busOf = () => {
  const logger = new MemoryLogger();
  return { logger, bus: new SettlingEventBus(new InProcEventBus(logger)) };
};

describe('SettlingEventBus', () => {
  test('без доставок — idle, delivered() сразу', async () => {
    const { bus } = busOf();

    expect(bus.idle).toBe(true);
    await bus.delivered();
  });

  test('delivered() ждёт отложенный обработчик и реакцию на его событие', async () => {
    const { bus } = busOf();
    const seen: string[] = [];
    bus.subscribe(Events.happened, async () => {
      await later(30);
      seen.push('happened');
      bus.publish(envelope(Events.followed.name));
    });
    bus.subscribe(Events.followed, async () => {
      await later(30);
      seen.push('followed');
    });

    bus.publish(envelope(Events.happened.name));
    expect(bus.idle).toBe(false);
    await bus.delivered();

    expect(seen).toEqual(['happened', 'followed']);
    expect(bus.idle).toBe(true);
  });

  test('ошибка обработчика — в лог шины, delivered() не бросает, остальные доставлены', async () => {
    const { bus, logger } = busOf();
    let other = false;
    bus.subscribe(Events.happened, async () => {
      await later(10);
      throw new Error('сбой реакции');
    });
    bus.subscribe(Events.happened, async () => {
      await later(20);
      other = true;
    });

    bus.publish(envelope(Events.happened.name));
    await bus.delivered();

    expect(other).toBe(true);
    expect(
      logger.records.some(
        (r) => r.level === 'error' && r.message.includes('сбой реакции'),
      ),
    ).toBe(true);
  });

  test('отписка снимает обработчик внутренней шины', async () => {
    const { bus } = busOf();
    let calls = 0;
    const off = bus.subscribe(Events.happened, async () => {
      calls++;
    });

    off();
    bus.publish(envelope(Events.happened.name));
    await bus.delivered();

    expect(calls).toBe(0);
  });
});
