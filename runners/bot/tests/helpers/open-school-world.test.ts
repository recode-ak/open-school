import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { EventDef, ok } from 'dmg-core';
import type { EventEnvelope } from 'dmg-core/app';
import * as v from 'valibot';
import { OpenSchoolWorld } from './open-school-world';
import type { SchoolWorld } from './open-school-world.types';

// Проводка школы в мир пакета: шина, часы, файлы бесед, люди, уборка каталога.
// Шаги, ожидание и стенограмма — тесты пакета `dmg-ui`.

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
const DAY = 24 * 60 * 60 * 1000;
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe('OpenSchoolWorld', () => {
  let world: SchoolWorld | undefined;

  afterEach(async () => {
    await world?.cleanup();
    world = undefined;
  });

  test('шина мира — шина приложения: settled() ждёт отложенную реакцию, пишущую в Telegram', async () => {
    const w = await OpenSchoolWorld.create('open-school-world-settled');
    world = w;
    w.core.app.eventBus.subscribe(Probe.poked, async () => {
      await later(50);
      await w.telegram.sendMessage({ chat_id: CHAT, text: 'отложенное' });
    });

    w.core.app.eventBus.publish(poke());
    await w.settled();

    expect(w.telegram.chat(CHAT).map((l) => l.text)).toEqual(['отложенное']);
  });

  test('cleanup() ждёт реакции до удаления каталога мира, затем каталога нет', async () => {
    const w = await OpenSchoolWorld.create('open-school-world-cleanup');
    const { dbDir } = w.core.app.fixtures;
    let failure: unknown;
    let wrote = false;
    w.core.app.eventBus.subscribe(Probe.poked, async () => {
      await later(30);
      try {
        await writeFile(`${dbDir}/probe.txt`, 'x');
        wrote = true;
      } catch (error) {
        failure = error;
      }
    });

    w.core.app.eventBus.publish(poke());
    await w.cleanup();

    expect(failure).toBeUndefined();
    expect(wrote).toBe(true);
    expect(existsSync(dbDir)).toBe(false);
  });

  test('перезапуск — над теми же файлами бесед: кнопка прежнего сообщения правит его же', async () => {
    world = await OpenSchoolWorld.create('open-school-world-restart');
    const person = world.person('marina');
    await person.say('/start');
    const menu = person.place();

    await world.restart();
    await person.press('🏫 Школа');

    expect(person.lines()).toHaveLength(1);
    expect(person.place().message_id).toBe(menu.message_id);
    expect(person.place().text).not.toBe(menu.text);
  });

  test('часы мира — часы приложения; шаг часов прогоняет только наступившие задания', async () => {
    const w = await OpenSchoolWorld.create('open-school-world-clock');
    world = w;
    const { app } = w.core;
    const before = app.now();
    const ran: string[] = [];
    const run = app.apiApp.runJob.bind(app.apiApp);
    app.apiApp.runJob = (module, job, trace) => {
      ran.push(job.name);
      return run(module, job, trace);
    };

    await w.clock('+1d');

    expect(app.now()).toBe(before + DAY);
    expect(ran).toContain('remindTasks');
    ran.length = 0;
    await w.clock('+1m');
    expect(ran).not.toContain('remindTasks');
  });

  test('сорванные записи задания — исключение шага часов, а не тишина', async () => {
    world = await OpenSchoolWorld.create('open-school-world-failed');
    world.core.app.apiApp.runJob = async () =>
      ok({ processed: 1, failed: 3 }) as never;

    await expect(world.clock('+1d')).rejects.toThrow('не записано 3');
  });

  test('гость с ключом человека мира — отказ, а не подмена', async () => {
    await expect(
      OpenSchoolWorld.create('open-school-world-guest-key', {
        guests: { marina: { telegram: 424_242, name: 'Чужой' } },
      }),
    ).rejects.toThrow('«marina» уже есть в мире данных');
  });

  test('экран считает по часам мира: «Ждёт» растёт вместе с ними', async () => {
    world = await OpenSchoolWorld.create('open-school-world-screen', {
      world: 'organizer-tasks',
    });
    const organizer = world.person('school-organizer');
    const waiting = async () => {
      await organizer.say('/tasks');
      return /Ждёт: (\d+) дн\./.exec(organizer.place().text)?.[1];
    };

    await world.clock('+1d');
    const first = Number(await waiting());
    await world.clock('+2d');

    expect(first).toBeGreaterThan(0);
    expect(Number(await waiting())).toBe(first + 2);
  });

  test('люди: uuid — из мира данных; незнакомец — `guests`', async () => {
    world = await OpenSchoolWorld.create('open-school-world-people', {
      guests: { stranger: { telegram: 424_242, name: 'Незнакомец' } },
    });

    const { user } = await world.core.app.userByTelegramId(1007);
    expect(world.person('marina').data.uuid).toBe(user.uuid);
    await world.person('stranger').say('/start');
    expect(world.person('stranger').lines()).toHaveLength(1);
  });
});
