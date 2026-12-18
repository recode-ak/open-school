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
// дело «Учёба стоит» (с 3-го дня) → «⏸ Пауза» → срок → хаб, дело ушло;
// пока пауза идёт, обход простоя дела не открывает; «▶️ Начать занятие» на
// паузе — шаг с заметкой «пауза закончилась», хаб снова «▶️ Учишься».
// Граница: виды экрана срока, строки сроков и отказы — код экрана
// `frontend/learning/logic/src/take-pause/pause-term.scode.test.ts`, тексты —
// снимки примеров; правило паузы и тишина обхода — домен.
// Время — управляемые часы мира: шаг Андрея выдан за 15 дней до якоря, так
// что `startAt` = якорь − 10 дней — его 5-й день без занятий; обход — на
// 10-й день (+5 дней), пауза на неделю ещё идёт.

const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2

const DAY = 24 * 60 * 60 * 1000;
/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

const STUDY = '🎓 Моя учёба';
const PAUSE = '⏸ Пауза';
const WEEK = 'Неделя';
const START = '▶️ Начать занятие';
const STUDYING = 'Учёба: ▶️ Учишься';
const PAUSE_ENDED = '⏸ Пауза закончилась — с возвращением.';
const TO_TASK = '▶️ К задаче';
const STREAM_TITLE = 'JS Core — Поток 2';
const EXTEND = '⏸ Продлить паузу';
const ONE_MORE_WEEK = 'Ещё неделя';
/** Свой срок: день — пауза до 7-го дня без занятий не доходит. */
const ONE_DAY = '1d';
const MENTOR_TOLD = 'Ментор получит сообщение.';
const ON_PAUSE = `на паузе в потоке «${STREAM_TITLE}» по`;
/** «Новое дело» обычного вида «Учёба стоит»: первый обход — на 5-й день. */
const STALLED_CASE = `📋 Новое дело: учёба в потоке «${STREAM_TITLE}» стоит 5 дн.`;

/** 5-й день без занятий Андрея. */
const FIFTH_DAY = CORE_EDUCATION_ANCHOR.getTime() - 10 * DAY;

/** Последний день паузы на неделю, взятой в 5-й день: шестой день после. */
const LAST_DAY = LocalZone.shortDay(
  LocalZone.of(TEST_SCHOOL.timeZone).dayOf(FIFTH_DAY + 6 * DAY),
);

/** Последний день той же паузы, продлённой на неделю встык. */
const EXTENDED_DAY = LocalZone.shortDay(
  LocalZone.of(TEST_SCHOOL.timeZone).dayOf(FIFTH_DAY + 13 * DAY),
);

/** Последний день паузы на день, продлённой на неделю встык, — конец фразы. */
const TOLD_DAY = LocalZone.sentenceEnd(
  LocalZone.shortDay(
    LocalZone.of(TEST_SCHOOL.timeZone).dayOf(FIFTH_DAY + 7 * DAY),
  ),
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
  const mentor = () => world.person(MENTOR_TG);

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

  test('пауза истекла, не вернулся: обход дня после → «Новое дело» конца паузы → «⏸ Продлить паузу» → «Ещё неделя» → хаб, дела нет', async () => {
    await andrey().say('/start');
    await andrey().press(STUDY);
    await andrey().press(PAUSE);
    await andrey().press(WEEK);

    clockOf(world).advance(7 * DAY);
    expectOk(await world.app.runJob(StreamModuleDef, InactivitySweepJobDef));
    await world.settled();
    expect(andrey().last().text).toContain(
      `📋 Новое дело: пауза в потоке «${STREAM_TITLE}» закончилась.`,
    );

    await andrey().press(TO_TASK);
    await andrey().press(EXTEND);
    await andrey().press(ONE_MORE_WEEK);
    expect(andrey().last().text).toContain(
      `⏸ Пауза продлена: по ${EXTENDED_DAY}`,
    );

    await world.settled();
    expect(await openTasksOf(world, ANDREY_TG)).toBe(0);
  });

  test('дело «Учёба стоит»: обход на 5-й день → «Новое дело» → «▶️ К задаче» → «⏸ Пауза» → «Неделя» → хаб на паузе, дела нет', async () => {
    expectOk(await world.app.runJob(StreamModuleDef, InactivitySweepJobDef));
    await world.settled();
    expect(andrey().last().text).toContain(STALLED_CASE);

    await andrey().press(TO_TASK);
    await andrey().press(PAUSE);
    await andrey().press(WEEK);
    expect(andrey().last().text).toContain(`Учёба: ⏸ На паузе по ${LAST_DAY}`);

    await world.settled();
    expect(await openTasksOf(world, ANDREY_TG)).toBe(0);
  });

  test('ментор и пауза: пауза на день с 5-го дня — ментору ничего; продление на неделю доходит до 7-го дня — итог «Ментор получит сообщение.», ментору одно «на паузе по …»', async () => {
    await mentor().say('/start');
    await andrey().say('/start');
    await andrey().press(STUDY);
    await andrey().press(PAUSE);
    await andrey().say(ONE_DAY);
    await world.settled();

    expect(andrey().last().text).not.toContain(MENTOR_TOLD);
    expect(
      mentor()
        .lines()
        .filter((line) => line.text.includes(ON_PAUSE)),
    ).toEqual([]);

    await andrey().press(EXTEND);
    await andrey().press(ONE_MORE_WEEK);
    expect(andrey().last().text).toContain(MENTOR_TOLD);
    await world.settled();

    const told = mentor()
      .lines()
      .filter((line) => line.text.includes(ON_PAUSE));
    expect(told).toHaveLength(1);
    expect(told[0]?.text).toContain(`${ON_PAUSE} ${TOLD_DAY}`);
  });
});
