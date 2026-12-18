import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import {
  GetStudentIdleUcDef,
  GetStudentInStreamUcDef,
  InactivitySweepJobDef,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { LocalZone } from '@o-scl/kernel';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import { settledTaskKinds } from '../helpers/open-task-kinds';
import type { TestClock } from '../helpers/test-clock';
import { waitUntil } from '../helpers/wait-until';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Простой: дела «Учёба стоит» студенту и «не занимается» ментору на
// `dmg-ui`. Путь человека сквозь сборку: обход (Job) → событие потоков →
// реакция открывает дело → событие задач → «📋 Новое дело» (строка — `notice`
// вклада) → «▶️ К задаче» → карточка дела в «Моих задачах» → переход в
// сторис своего модуля («▶️ К учёбе» — шаг занятия, «⏰ Напомнить позже» —
// экран срока) → решение → дело закрывает реакция. Пути, которых нет ниже: «Новое
// дело» по `task.task.opened`, «▶️ К задаче» и чужой ключ — `tasks.e2e.test.ts`
// (от вида не зависят).
// Граница: тексты карточек и экранов — тесты кода вкладов, экрана «⏰ Напомнить позже»
// и снимки примеров; здесь — только строки, по которым видно, что путь
// дошёл, ряды кнопок живой карточки и экрана срока (снимок сервиса кнопок
// вклада не рисует). Пороги, «один раз на простой», срок «Напомнить позже» и сброс
// — агрегат студента, Job и сверка (домен); разбор срока — `StudyTerm` и
// экран; права — Policy и UC.
// Время — управляемые часы мира: Андрей учится в идущем потоке, шаг выдан
// за 15 дней до якоря, так что `startAt` = якорь − 10 дней — его 5-й день без
// занятий: первый обход — на нём (дело студенту — с 3-го дня, пропущенные
// 3–4-й обход не задевают); 7-й — ещё +2 дня. «Ровно одно» — после тишины `QUIET_MS`.
// Обход — `InactivitySweepJob` через `world.app.runJob` (в мире расписания
// нет), сверка при старте — `SyncStudentTasksJob` после `world.restart()`.

const ANDREY_TG = 1003; // «Андрей» — студент потока 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';

const DAY = 24 * 60 * 60 * 1000;
/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

const NEW_CASE = '📋 Новое дело';
const STALLED_CASE =
  '📋 Новое дело: учёба в потоке «JS Core — Поток 2» стоит 5 дн.';
const IDLE_CASE =
  '📋 Новое дело: Андрей не занимается 7 дн. в потоке «JS Core — Поток 2».';
const STILL_IDLE = 'Андрей всё ещё не занимается в потоке «JS Core — Поток 2»';
const REMIND_CHOSEN = 'Напоминаю в выбранный тобой срок.';
const OLD_STALLED = 'ментор может снять';
const OLD_CANDIDATE = 'Кандидат на снятие';
const TO_TASK = '▶️ К задаче';
const TASKS = '📋 Мои задачи';
const NOTHING = 'Ничего не ждёт. Новое дело придёт сообщением';
const MAIN_MENU = '↩️ Главное меню';
const PROFILE = '👤 Профиль';
const BACK = 'Назад';
const YES = 'Да';

const STALLED_HEAD = '⚠️ Учёба в потоке «JS Core — Поток 2» стоит 5 дн.';
const MENTOR_SOON = 'На 7-й день о простое узнает ментор';
const MENTOR_KNOWS = 'Ментор уже знает о простое';
const TO_STUDY = '▶️ К учёбе';
const PAUSE = '⏸ Пауза';
const TO_STUDY_EFFECT = `${TO_STUDY} — откроется твой шаг`;
const DROP = '🚪 Покинуть учёбу';
const DROP_EFFECT = `${DROP} — учёба в этом потоке закончится`;
const DROP_CONFIRM = 'Покинуть учёбу?';
const DROPPED = '🚪 Ты покинул учёбу в потоке «JS Core — Поток 2».';
const LEFT = 'покинул учёбу';
const START_SESSION = '▶️ Начать занятие';

const IDLE_HEAD = '🛑 Андрей не занимается 7 дн. в потоке «JS Core — Поток 2»';
const ADVICE = 'Рекомендую связаться и спросить, как дела и нужна ли помощь.';
const PROGRESS = '📊 Пройдено шагов:';
const STALLED_SINCE = '📨 Дело «Учёба стоит» у студента с';
const KEEP_LINE = '⏰ Напомнить позже:';
const WHO = '👤 Кто: Андрей';
const WAITS = '⏳ Ждёт:';
const KEEP = '⏰ Напомнить позже';
const KEEP_EFFECT = `${KEEP} — выберешь, когда напомнить тебе`;
const KEEP_QUESTION = '⏰ Когда напомнить, если учёба так и будет стоять?';
const WEEK = 'Через неделю';
const TWO_WEEKS = 'Через две недели';
const SILENT = '🔕 Не напоминать';
/** Итог со сроком: день напоминания по зоне, имя студента. */
const keptUntil = (day: string) =>
  `✅ Напомню ${day}, если Андрей не начнёт заниматься.`;
/** Итог: дата записи «перестал учиться» не сдвинулась. */
const recordKept = (day: string) =>
  `Запись «перестал учиться» — ${day}, как была.`;
const KEPT_QUIET = '✅ Напоминать не буду.';
const BAD_TERM =
  'Такой срок не подходит — можно от одного дня до восьми недель.';
const TERM_FORMAT = '5d — пять дней, 2w — две недели';
const KEPT_NOTICE =
  '👤 Ментор знает, что учёба в потоке «JS Core — Поток 2» стоит';
/** Срок паузы на экране «⏸ Пауза» — по нему видно, что экран открылся. */
const PAUSE_WEEK = 'Неделя';

/** Андрей бездействует 5 дней: шаг выдан за 15 дней до якоря. */
const FIFTH_DAY = CORE_EDUCATION_ANCHOR.getTime() - 10 * DAY;

/** Даты экрана — по зоне школы: зона людей мира не задана. */
const ZONE = LocalZone.of(TEST_SCHOOL.timeZone);

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Ряды клавиатуры сообщения: подписи кнопок по рядам. */
const rowsOf = (line: BotChatLine): string[][] =>
  line.keyboard.map((row) => row.map((button) => button.text));

/** Сообщения человека, текст которых содержит `words`. */
const linesWith = (person: BotPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

function clockOf(world: BotWorld): TestClock {
  const { clock } = world.app;
  if (clock === undefined) throw new Error('у мира нет часов');
  return clock;
}

const sweep = async (world: BotWorld) =>
  expectOk(await world.app.runJob(StreamModuleDef, InactivitySweepJobDef));

const syncTasks = async (world: BotWorld) =>
  expectOk(await world.app.runJob(StreamModuleDef, SyncStudentTasksJobDef));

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

/** Простой записи Андрея глазами ментора потока. */
const idleOf = async (world: BotWorld) =>
  expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentIdleUcDef.command({ streamId: STREAM, studentId: RECORD }),
      await world.app.userByTelegramId(MENTOR_TG),
      testTrace(),
    ),
  );

/** Запись Андрея в потоке глазами самого Андрея. */
const recordOf = async (world: BotWorld) =>
  expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId: STREAM }),
      await world.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  ).student;

/** Ждёт, пока у человека не придёт «Новое дело» с `text`, и тишины после. */
const newCaseOf = async (
  person: BotPerson,
  text: string,
): Promise<BotChatLine> => {
  await waitUntil(() => linesWith(person, text).length > 0);
  await Bun.sleep(QUIET_MS);
  const [line] = linesWith(person, text);
  if (line === undefined) throw new Error(`нет «${text}»`);
  return line;
};

/** «▶️ К задаче» на сообщении «Нового дела»: карточка дела. */
const toCase = async (person: BotPerson, line: BotChatLine) =>
  person.tap(buttonData(line, TO_TASK), line.message_id);

describe('простой: дело «Учёба стоит» у студента (BotWorld)', () => {
  let world: BotWorld;

  const andrey = () => world.person(ANDREY_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-inactivity-e2e', {
      clock: { startAt: FIFTH_DAY },
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Первый обход — на 5-й день (порог — 3-й): «Новое дело» Андрею → «▶️ К задаче» → карточка. */
  const stalledCard = async (): Promise<BotChatLine> => {
    await sweep(world);
    const line = await newCaseOf(andrey(), NEW_CASE);
    await toCase(andrey(), line);
    return line;
  };

  test('Е-1. первый обход на 5-й день (порог — 3-й): одно «Новое дело» → карточка «Учёба стоит» (ряды) → «▶️ К учёбе» — шаг с «Начать занятие» → «Назад» — та же карточка → занятие начато — дело ушло, «/tasks» — «Ничего не ждёт»', async () => {
    await sweep(world);
    const line = await newCaseOf(andrey(), NEW_CASE);

    expect(linesWith(andrey(), NEW_CASE)).toHaveLength(1);
    expect(line.text).toBe(STALLED_CASE);
    expect(linesWith(andrey(), OLD_STALLED)).toEqual([]);
    expect(linesWith(mentor(), NEW_CASE)).toEqual([]);

    await toCase(andrey(), line);
    const card = andrey().last();
    expect(card.text).toContain(STALLED_HEAD);
    expect(card.text).toContain(MENTOR_SOON);
    expect(card.text).toContain(TO_STUDY_EFFECT);
    expect(card.text).toContain(DROP_EFFECT);
    expect(rowsOf(card)).toEqual([[TO_STUDY, PAUSE, DROP], [MAIN_MENU]]);

    await andrey().press(TO_STUDY);
    expect(labelsOf(andrey().last())).toContain(START_SESSION);

    await andrey().press(BACK);
    expect(andrey().last().text).toContain(STALLED_HEAD);
    expect(rowsOf(andrey().last())).toEqual([
      [TO_STUDY, PAUSE, DROP],
      [MAIN_MENU],
    ]);

    await andrey().press(TO_STUDY);
    await andrey().press(START_SESSION);
    await waitUntil(async () => (await openTasksOf(world, ANDREY_TG)) === 0);

    // Фактически: без дел кнопки «📋 Мои задачи» в меню нет — «Мои задачи»
    // открывает команда.
    await andrey().say('/start');
    expect(
      labelsOf(andrey().last()).filter((label) => label.startsWith(TASKS)),
    ).toEqual([]);
    await andrey().say('/tasks');
    expect(andrey().last().text).toContain(NOTHING);
  });

  test('Е-2. «🚪 Покинуть учёбу» с карточки → «Покинуть учёбу?» → «Да» → итог, дела простоя закрыты, дело отзывов открыто; ментору — «покинул учёбу», запись abandoned', async () => {
    await stalledCard();

    await andrey().press(DROP);
    expect(andrey().last().text).toContain(DROP_CONFIRM);
    await andrey().press(YES);
    await waitUntil(() => linesWith(mentor(), LEFT).length > 0);

    // Фактически: следом за итогом приходит «📋 Новое дело» об отзывах (окно
    // «ушёл») — итог ищем по тексту, а не последним сообщением.
    expect(linesWith(andrey(), DROPPED)).toHaveLength(1);
    // Окно «ушёл» открывает Андрею дело отзывов (Т3 Ф6) вперегонки с показом
    // «Моих задач»: над заметкой — его карточка или «Ничего не ждёт». Дела
    // простоя закрыты — виды задач в домене, тексты карточки — у вклада.
    const { subjectReviews } = PEER_REVIEW_TASK_KINDS;
    expect(
      await settledTaskKinds(world.app, ANDREY_TG, [subjectReviews]),
    ).toEqual([subjectReviews]);
    expect(await recordOf(world)).toMatchObject({ status: 'abandoned' });
  });

  test('Е-7. перезапуск со сверкой до занятия — второго «Нового дела» нет, в меню «📋 Мои задачи (1)»', async () => {
    await sweep(world);
    await newCaseOf(andrey(), NEW_CASE);

    world = await world.restart();
    await syncTasks(world);
    await Bun.sleep(QUIET_MS);

    expect(linesWith(andrey(), NEW_CASE)).toHaveLength(1);
    await andrey().say('/start');
    expect(labelsOf(andrey().last())).toContain(`${TASKS} (1)`);
  });
});

describe('простой: дело «не занимается» у ментора и «⏰ Напомнить позже» (BotWorld)', () => {
  let world: BotWorld;

  const andrey = () => world.person(ANDREY_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-idle-e2e', {
      clock: { startAt: FIFTH_DAY },
    });
    await sweep(world);
    await newCaseOf(andrey(), NEW_CASE);
    clockOf(world).advance(2 * DAY);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** 7-й день: обход → «Новое дело» ментору → «▶️ К задаче» → карточка. */
  const idleCard = async (): Promise<BotChatLine> => {
    await sweep(world);
    const line = await newCaseOf(mentor(), NEW_CASE);
    await toCase(mentor(), line);
    return line;
  };

  /** С карточки дела — экран срока «⏰ Напомнить позже». */
  const toKeep = async (): Promise<void> => {
    await idleCard();
    await mentor().press(KEEP);
  };

  test('Е-3. 7-й день: ментору одно «Новое дело» → карточка (ряды) → «⏰ Напомнить позже» → срок (ряды, дни сроков из keepEnds) → «Через неделю» → итог с датой напоминания, той же датой записи и «Ничего не ждёт»; Андрею «👤 Ментор знает…» (ряды «▶️ К учёбе», «⏸ Пауза») → «▶️ К учёбе» — шаг; его дело на месте', async () => {
    await sweep(world);
    const line = await newCaseOf(mentor(), NEW_CASE);

    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(1);
    expect(line.text).toBe(IDLE_CASE);
    expect(linesWith(mentor(), OLD_CANDIDATE)).toEqual([]);
    expect(linesWith(andrey(), NEW_CASE)).toHaveLength(1);

    await toCase(mentor(), line);
    const card = mentor().last();
    expect(card.text).toContain(IDLE_HEAD);
    expect(card.text).toContain(ADVICE);
    expect(card.text).toContain(PROGRESS);
    expect(card.text).toContain(STALLED_SINCE);
    expect(card.text).toContain(WHO);
    expect(card.text).toContain(WAITS);
    expect(card.text).toContain(KEEP_EFFECT);
    expect(card.text).not.toContain(KEEP_LINE);
    expect(rowsOf(card)).toEqual([[KEEP], [PROFILE], [MAIN_MENU]]);

    await mentor().press(KEEP);
    const before = await idleOf(world);
    const ends = before.keepEnds;
    const recordAt = before.lapse?.recordAt;
    if (ends === undefined || recordAt === undefined) {
      throw new Error('нет сроков keepEnds или прогноза цепочки');
    }
    expect(mentor().last().text).toContain(KEEP_QUESTION);
    expect(mentor().last().text).toContain(
      `${ZONE.formatShortDate(ends.week)}, через две недели`,
    );
    expect(mentor().last().text).toContain(ZONE.formatShortDate(recordAt));
    // Фактическая раскладка (spec SC-2): неделя и две — одним рядом, «не
    // напоминать» — вторым; «✍️ Свой срок» кнопкой нет — подсказка зовёт
    // писать сразу.
    expect(rowsOf(mentor().last())).toEqual([
      [WEEK, TWO_WEEKS],
      [SILENT],
      [BACK],
    ]);

    await mentor().press(WEEK);
    await waitUntil(() => linesWith(andrey(), KEPT_NOTICE).length > 0);
    await Bun.sleep(QUIET_MS);

    const until = (await idleOf(world)).keep?.until;
    if (until === undefined) throw new Error('нет срока «Напомнить позже»');
    // «Через неделю» на экране и срок решения — одно правило (К3)
    expect(until).toBe(ends.week);
    expect(mentor().last().text).toContain(
      keptUntil(ZONE.formatShortDate(until)),
    );
    expect(mentor().last().text).toContain(
      recordKept(ZONE.formatShortDate(recordAt)),
    );
    expect(mentor().last().text).not.toContain('..');
    expect(mentor().last().text).toContain(NOTHING);

    const kept = linesWith(andrey(), KEPT_NOTICE);
    expect(kept).toHaveLength(1);
    expect(rowsOf(kept[0] as BotChatLine)).toEqual([[TO_STUDY], [PAUSE]]);
    await andrey().press(TO_STUDY);
    expect(labelsOf(andrey().last())).toContain(START_SESSION);

    await andrey().say('/tasks');
    expect(andrey().last().text).toContain(MENTOR_KNOWS);
  });

  test('Е-4. срок «Напомнить позже» настал: перезапуск со сверкой накануне — «Нового дела» нет; обход в день срока — ментору «всё ещё не занимается» → карточка со строкой решения', async () => {
    await toKeep();
    await mentor().press(WEEK);
    await waitUntil(() => linesWith(andrey(), KEPT_NOTICE).length > 0);
    const until = (await idleOf(world)).keep?.until;
    if (until === undefined) throw new Error('нет срока «Напомнить позже»');

    clockOf(world).set(until - DAY);
    world = await world.restart();
    await syncTasks(world);
    await sweep(world);
    await Bun.sleep(QUIET_MS);
    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(1);

    clockOf(world).set(until);
    await sweep(world);
    await waitUntil(() => linesWith(mentor(), NEW_CASE).length > 1);
    await Bun.sleep(QUIET_MS);

    const cases = linesWith(mentor(), NEW_CASE);
    expect(cases).toHaveLength(2);
    const line = cases[1] as BotChatLine;
    expect(line.text).toContain(STILL_IDLE);
    expect(line.text).toContain(REMIND_CHOSEN);
    await toCase(mentor(), line);
    expect(mentor().last().text).toContain(KEEP_LINE);
    expect(rowsOf(mentor().last())).toEqual([[KEEP], [PROFILE], [MAIN_MENU]]);
  });

  test('Е-5. свой срок: «9w» — отказ над экраном срока, формат один раз, кнопки сроков и «Назад» на месте, решения нет; «Назад» — карточка; «⏰ Напомнить позже» → «12d» — итог с датой через 12 дней', async () => {
    await toKeep();

    await mentor().say('9w');
    // Отказ первого текста (dmg-ui 0.46, D-UI-199): экран срока с замечанием
    // над ним — кнопки сроков и «Назад» на месте, отмены нет, ввод ждёт
    // снова. Формат срока звучит один раз — в подсказке экрана.
    const refused = mentor().last();
    expect(refused.text).toContain(BAD_TERM);
    expect(refused.text).toContain(KEEP_QUESTION);
    expect(refused.text.indexOf(BAD_TERM)).toBeLessThan(
      refused.text.indexOf(KEEP_QUESTION),
    );
    expect(refused.text.split(TERM_FORMAT)).toHaveLength(2);
    expect(rowsOf(refused)).toEqual([[WEEK, TWO_WEEKS], [SILENT], [BACK]]);
    expect((await idleOf(world)).keep).toBeUndefined();

    await mentor().press(BACK);
    expect(mentor().last().text).toContain(IDLE_HEAD);
    expect((await idleOf(world)).keep).toBeUndefined();

    await mentor().press(KEEP);
    await mentor().say('12d');
    await waitUntil(() => linesWith(andrey(), KEPT_NOTICE).length > 0);

    const keep = (await idleOf(world)).keep;
    if (keep?.until === undefined)
      throw new Error('нет срока «Напомнить позже»');
    expect(ZONE.dayOf(keep.until)).toBe(ZONE.dayOf(keep.at + 12 * DAY));
    expect(mentor().last().text).toContain(
      keptUntil(ZONE.formatShortDate(keep.until)),
    );
    expect(mentor().last().text).not.toContain('..');
  });

  test('Е-6. «🔕 Не напоминать» → итог «напоминать не буду» с датой записи; через 30 дней обход — ментору «Нового дела» нет', async () => {
    await toKeep();
    const recordAt = (await idleOf(world)).lapse?.recordAt;
    if (recordAt === undefined) throw new Error('нет прогноза цепочки');

    await mentor().press(SILENT);
    await waitUntil(() => linesWith(andrey(), KEPT_NOTICE).length > 0);

    expect(mentor().last().text).toContain(KEPT_QUIET);
    expect(mentor().last().text).toContain(
      recordKept(ZONE.formatShortDate(recordAt)),
    );
    expect((await idleOf(world)).keep).toEqual({
      at: expect.any(Number),
    });

    clockOf(world).advance(30 * DAY);
    await sweep(world);
    await Bun.sleep(QUIET_MS);

    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(1);
  });

  test('Е-7. Андрею «👤 Ментор знает…» → «⏸ Пауза» — экран срока паузы своей записи', async () => {
    await toKeep();
    await mentor().press(WEEK);
    await world.settled();
    const [kept] = linesWith(andrey(), KEPT_NOTICE);
    if (kept === undefined) throw new Error('нет сообщения «Ментор знает»');

    await andrey().tap(buttonData(kept, PAUSE), kept.message_id);
    await world.settled();

    expect(labelsOf(andrey().last())).toContain(PAUSE_WEEK);
  });

  test('Е-9. охранный: беседа ментора стоит на экране срока, бот перезапущен — лежащая кнопка «Через неделю» решает (имена экрана и действий прежние)', async () => {
    await toKeep();
    world = await world.restart();

    await mentor().press(WEEK);
    await world.settled();

    expect((await idleOf(world)).keep?.until).toBeDefined();
    expect(linesWith(andrey(), KEPT_NOTICE)).toHaveLength(1);
  });
});

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: BotWorld, tg: number): string =>
  join(
    world.conversations,
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

/** Снимок беседы: адрес экрана и ссылки кнопок — как их пишет беседа. */
type Snapshot = {
  screen: {
    instance: { address: { screen: string; params: Record<string, unknown> } };
  };
  refs: { ref: string; kind: string; label: string }[];
};

/** Экран кандидата на снятие прежней версии: адрес снимка и ссылки. */
const OLD_SCREEN = 'openSchoolUi/streams/removeCandidate';
const OLD_PARAMS = { streamId: STREAM, studentId: RECORD };
const OLD_LINK = '🛑 Кандидат на снятие';
const NOT_RESTORED = 'Прежний экран не восстановлен — начнём сначала.';
const GREETING = 'Привет, Алексей!';

describe('простой: лежащие снимки и кнопки экрана кандидата (BotWorld)', () => {
  let world: BotWorld;

  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-idle-old-e2e', {
      clock: { startAt: FIFTH_DAY + 2 * DAY },
    });
    await sweep(world);
    await newCaseOf(mentor(), NEW_CASE);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /**
   * Снимок прежней версии: бот остановлен (остановка дописывает снимок беседы
   * на диск), снимок правится на диске, бот поднимается заново и читает его.
   */
  const rewriteSnapshot = async (
    change: (snapshot: Snapshot) => void,
  ): Promise<void> => {
    world = await world.restart();
    const file = conversationFile(world, MENTOR_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    change(snapshot);
    await Bun.write(file, JSON.stringify(snapshot));
    world = await world.restart();
  };

  test('Е-8. снимок беседы на экране кандидата — любое сообщение: «не восстановлен» и главное меню; снятия нет', async () => {
    await mentor().say('/tasks');
    await rewriteSnapshot((snapshot) => {
      snapshot.screen.instance.address = {
        screen: OLD_SCREEN,
        params: { ...OLD_PARAMS },
      };
    });

    await mentor().say('привет');

    expect(linesWith(mentor(), NOT_RESTORED)).toHaveLength(1);
    expect(labelsOf(mentor().last())).toContain(`${TASKS} (1)`);
    expect(await recordOf(world)).toMatchObject({ status: 'active' });
  });

  test('Е-8. кнопка-ссылка лежащего «Кандидат на снятие» — ответ без сбоя, домен не вызван, запись учится', async () => {
    const [line] = linesWith(mentor(), NEW_CASE);
    if (line === undefined) throw new Error('нет «Нового дела»');
    const button = buttonData(line, TO_TASK);
    await rewriteSnapshot((snapshot) => {
      const index = snapshot.refs.findIndex((ref) => ref.ref === button);
      if (index < 0) throw new Error('в снимке нет кнопки уведомления');
      snapshot.refs[index] = {
        ref: button,
        kind: 'open',
        address: { screen: OLD_SCREEN, params: { ...OLD_PARAMS } },
        label: OLD_LINK,
      } as Snapshot['refs'][number];
    });
    const lines = mentor().lines().length;

    await mentor().tap(button, line.message_id);
    await Bun.sleep(QUIET_MS);

    // Фактически (dmg-ui 0.44.0): адрес кнопки не восстановлен — ответ на
    // нажатие без текста, «Прежний экран не восстановлен — начнём сначала.»
    // и главное меню; ошибок в логе нет.
    expect(world.lastAnswer()).toBeUndefined();
    expect(
      mentor()
        .lines()
        .slice(lines)
        .map((one) => one.text),
    ).toEqual([NOT_RESTORED, expect.stringContaining(GREETING)]);
    expect(labelsOf(mentor().last())).toContain(`${TASKS} (1)`);
    expect(
      world.logger.records.filter((record) => record.level === 'error'),
    ).toEqual([]);
    expect(await recordOf(world)).toMatchObject({ status: 'active' });
  });
});
