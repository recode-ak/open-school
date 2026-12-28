import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { StreamEvents, StudentEvents } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import { envelopeOf } from '../helpers/envelope-of';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';

// «Ответ задерживается… не выйдет — напишем»: снятое действие доходит до чата
// нажавшего — и ни до кого больше.
// Граница: само событие, его автор и причина — на сборке с polis,
// `open-school-app.stream-polis.test.ts`; тексты — снимки.

const REASON = 'Набор закрыт';

describe('E2E: действие не состоялось (мир бота)', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('action-cancelled-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Поля события, общие потоку и записи. */
  const told = (by: string) => ({
    streamId: testUuid('поток'),
    streamTitle: 'Летний поток',
    by: world.person(by).uuid,
    reason: REASON,
  });
  const cancelStream = (by: string) =>
    envelopeOf(StreamEvents.actionCancelled, {
      ...told(by),
      action: 'complete',
    });
  const cancelStudent = (by: string) =>
    envelopeOf(StudentEvents.actionCancelled, {
      ...told(by),
      studentId: testUuid('запись'),
      action: 'enroll',
    });

  test.each([
    ['поток — ментору', 'dev', 'andrey', cancelStream],
    ['запись — студенту', 'andrey', 'dev', cancelStudent],
  ])('%s: одно сообщение с потоком и причиной', async (_, by, other, event) => {
    world.core.app.eventBus.publish(event(by));
    await world.settled();

    const lines = world.person(by).lines();
    expect(lines).toHaveLength(1);
    expect(lines[0]?.text).toContain('Летний поток');
    expect(lines[0]?.text).toContain(REASON.toLowerCase());
    expect(world.person(other).lines()).toEqual([]);
  });
});
