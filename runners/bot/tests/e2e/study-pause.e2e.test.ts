import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  InactivitySweepJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { LocalZone } from '@o-scl/kernel';
import { expectOk, testTrace } from 'dmg-core/testing';
import { type BotPerson, BotWorld } from '../helpers/bot-world';
import type { TestClock } from '../helpers/test-clock';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Пауза в «Моей учёбе» на боевой сборке бота (мир `core-education`) — путь
// студента: хаб → «⏸ Пауза» → «Неделя» → хаб записи с итогом и «на паузе»;
// пока пауза идёт, обход простоя дела не открывает; «▶️ Начать занятие» на
// паузе — шаг с заметкой «пауза закончилась», хаб снова «▶️ Учишься».
// Граница: виды экрана срока, строки сроков и отказы — код экрана
// `frontend/learning/logic/src/take-pause/pause-term.scode.test.ts`, тексты —
// снимки примеров; правило паузы и тишина обхода — домен.
// Время — управляемые часы мира: шаг Андрея выдан за 15 дней до якоря, так
// что `startAt` = якорь − 10 дней — его 5-й день без занятий; обход — на
// 10-й день (+5 дней), пауза на неделю ещё идёт.

const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2

const DAY = 24 * 60 * 60 * 1000;
/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

const STUDY = '🎓 Моя учёба';
const PAUSE = '⏸ Пауза';
const WEEK = 'Неделя';
const START = '▶️ Начать занятие';
const STUDYING = 'Учёба: ▶️ Учишься';
const PAUSE_ENDED = '⏸ Пауза закончилась — с возвращением.';

/** 5-й день без занятий Андрея. */
const FIFTH_DAY = CORE_EDUCATION_ANCHOR.getTime() - 10 * DAY;

/** Последний день паузы на неделю, взятой в 5-й день: шестой день после. */
const LAST_DAY = LocalZone.shortDay(
  LocalZone.of(TEST_SCHOOL.timeZone).dayOf(FIFTH_DAY + 6 * DAY),
);

const labelsOf = (person: BotPerson): string[] =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

function clockOf(world: BotWorld): TestClock {
  const { clock } = world.app;
  if (clock === undefined) throw new Error('у мира нет часов');
  return clock;
}

/** Сколько дел ждёт человека `tg`: чтение модуля задач мимо беседы. */
const openTasksOf = async (world: BotWorld, tg: number): Promise<number> =>
  expectOk(
    await world.app.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      await world.app.userByTelegramId(tg),
      testTrace(),
    ),
  ).total;

describe('E2E: пауза в «Моей учёбе» (беседа)', () => {
  let world: BotWorld;

  const andrey = () => world.person(ANDREY_TG);

  beforeEach(async () => {
    world = await BotWorld.create('study-pause-e2e', {
      clock: { startAt: FIFTH_DAY },
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('хаб → «⏸ Пауза» → «Неделя» → хаб на паузе; обход на 10-й день — дела нет; «▶️ Начать занятие» кончает паузу', async () => {
    await andrey().say('/start');
    await andrey().press(STUDY);
    expect(labelsOf(andrey())).toContain(PAUSE);

    await andrey().press(PAUSE);
    expect(labelsOf(andrey())).toContain(WEEK);

    await andrey().press(WEEK);
    const hub = andrey().last().text;
    expect(hub).toContain(`⏸ Ты на паузе по ${LAST_DAY}`);
    expect(hub).toContain(`Учёба: ⏸ На паузе по ${LAST_DAY}`);

    clockOf(world).advance(5 * DAY);
    expectOk(await world.app.runJob(StreamModuleDef, InactivitySweepJobDef));
    await Bun.sleep(QUIET_MS);
    expect(await openTasksOf(world, ANDREY_TG)).toBe(0);

    await andrey().say('/study');
    expect(andrey().last().text).toContain(`На паузе по ${LAST_DAY}`);
    await andrey().press(START);
    expect(andrey().last().text).toContain(PAUSE_ENDED);

    await andrey().say('/study');
    expect(andrey().last().text).toContain(STUDYING);
  });
});
