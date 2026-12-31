import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import {
  OpenMissedRoundsJobDef,
  PeerReviewModuleDef,
  REVIEW_ROUND_TASK_KINDS,
  REVIEW_WINDOW_DAYS,
} from '@o-scl/domain/peer-review/contract';
import {
  CompleteStepUcDef,
  ReinstateStudentUcDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace, testUuid } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../../src/ui/open-school-bot.const';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { openTaskKinds } from '../helpers/open-task-kinds';
import { ReviewRounds } from '../helpers/review-rounds';
import { streamTasksOf } from '../helpers/stream-tasks-of';
import {
  completeStudent,
  dropStudent,
  makeStudentActive,
  startSession,
} from '../helpers/student-fate';

// Итог и отзывы задачами «На мне» на боевой сборке бота (мир
// `core-education`). Путь человека сквозь сборку: событие потоков или
// отзывов → реакция открывает задачу → «📋 Новая задача» (строка — `notice`
// вклада) → «▶️ К задаче» → карточка задачи → сторис владельца (экран итога,
// ввод отзыва, окно отзывов) → назад в «На мне» → задачу закрывает
// реакция или сверка.
// - Е-1: последний шаг Андрея → ментору задача «Пора поставить итог» → итог →
//   «На мне» с заметкой; Андрею «Итог по модулю» со строкой об отзыве;
// - Е-2: ментору «Отзыв о студенте» → окно → ввод → «Готово»: дело `done`;
// - Е-3: Андрею «Отзывы после потока» → окно → ввод → назад в окно →
//   «Назад» — карточка «ещё не отправлен»; «Готово» — круг закрыт, дел нет;
// - Е-4: уход Андрея → оба дела круга «ушёл»; возврат — дела `cancelled`;
// - Е-5: срок вышел — карточек нет, дела `expired`, о каждом одно сообщение;
// - Е-6: сверки после перезапуска о тех же делах не говорят второй раз;
// - Е-7: ссылки лежащих «Студент прошёл программу» и «Окно отзывов»;
// - Е-8: кнопка живой карточки отзывов после закрытия окна — текст окна.
// Утренняя сводка — `runJob` задания задач, как и сверка.
// Граница: тексты карточек дословно — тесты кода вкладов и снимки; когда круг
// и его дела закрываются — `open-school-app.rounds.test.ts`; «Новая задача» по
// виду — `tasks.e2e.test.ts`; кто видит отзывы —
// `peer-review-notifications.e2e.test.ts`.
// Сверка при старте — `runJob` после `world.restart()`: перезапуск мира
// пересобирает процесс бота, задания модулей в мире по расписанию не идут.

/** Сообщение о закрытом окне — начало; текст держит снимок. */
const WINDOW_MISSED = '📋 Окно отзывов по потоку';
const ANDREY_USER = '33333333-3333-3333-3333-333333333333';
const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const MARINA_TG = 1007; // «Марина» — запись потока 2 (`f1f1…`)
const MENTOR_USER = '44444444-4444-4444-4444-444444444444';
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
const MARINA_RECORD = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';

/** Шаги модуля потока 2 в порядке выдачи: на последнем — программа пройдена. */
const PROGRAM_STEPS = [
  'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0',
  'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1',
  'd2d2d2d2-d2d2-d2d2-d2d2-d2d2d2d2d2d2',
  'd6d6d6d6-d6d6-d6d6-d6d6-d6d6d6d6d6d6',
  'd7d7d7d7-d7d7-d7d7-d7d7-d7d7d7d7d7d7',
] as const;

const DAY = 24 * 60 * 60 * 1000;
const NEW_CASE = '📋 Новая задача';
const TO_TASK = '▶️ К задаче';
const TASKS = '📋 На мне';
const BACK = 'Назад';
const YES = 'Да';

const OUTCOME_CASE = '📋 Новая задача: Андрей ждёт итога — программа пройдена.';
const OLD_FINISHED = 'прошёл программу';
const OUTCOME_HEAD =
  '🏁 Андрей ждёт итога: программа модуля в потоке «JS Core — Поток 2» пройдена';
const SET_OUTCOME = '🏁 Поставить итог';
const ADVANCED = '✅ Пройден';
const OUTCOME_SET = '✅ Итог поставлен: Андрей — модуль пройден.';
const STUDY_OUTCOME = '🎓 Итог по модулю';
const REVIEW_LINE = '✍️ Ментор может написать отзыв о твоей учёбе';

const MENTOR_REVIEW_CASE =
  '📋 Новая задача: отзыв о студенте — Андрей, окно закроется: 26 сентября, 09:00.';
const MENTOR_REVIEW_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: модуль пройден';
const WRITE_REVIEW = '✍️ Написать отзыв';
const TO_ANDREY = 'Студент — Андрей';
const DRAFT = '📝 Отзыв записан, но ещё не отправлен.';
const DONE = '✅ Готово';
const SENT = '✅ Отправлено.';

const ANDREY_REVIEWS_CASE =
  '📋 Новая задача: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзывы, окно закроется: 26 сентября, 09:00.';
const ANDREY_LEFT_CASE =
  '📋 Новая задача: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзыв ментору, окно закроется: 26 сентября, 09:00.';
const MENTOR_LEFT_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: студент покинул учёбу';
/** Счётчик карточки Андрея: записано `done` из трёх адресатов мира. */
const writtenOf = (done: number) => `✍️ Написано: ${done} из 3`;
const TO_MENTOR = 'Ментор — Алексей';
/** Вопрос окна отзывов: по нему видно, что открыто окно. */
const CAMPAIGN_ASK = 'О ком расскажешь?';
const WINDOW_CLOSED = '⌛ Окно отзывов уже закрыто.';
/** Кнопка прежнего окна: круга по его id нет. */
const OLD_WINDOW = 'Эта кнопка из прежней версии.';
const TO_HUB = '↩️ Мои отзывы';
const HUB_TITLE = '💬 Мои отзывы';
/** Ответ бота на кнопку прошлого сообщения (`OPEN_SCHOOL_BOT_STALE_ANSWER`). */
const STALE_ANSWER = 'Кнопка устарела.';

const REVIEW_TEXT = 'Андрей разбирался в задачах сам и помогал другим.';

const { ended, left } = REVIEW_ROUND_TASK_KINDS;
/** Круг Андрея: закончил учёбу и ушёл из неё — разные круги. */
const ENDED = {
  scopeId: STREAM,
  subjectId: ANDREY_USER,
  fateKind: 'completed',
} as const;
const LEFT = { ...ENDED, fateKind: 'left' } as const;
// Поток мира после итога Андрея никого больше не учит, но «поток можно
// завершить» ментора ждёт и этих отзывов: здесь его нет до конца окна.
const { outcomeDue, completable } = STREAM_TASK_KINDS;

/** Ряды клавиатуры сообщения: подписи кнопок по рядам. */
const rowsOf = (line: BotChatLine): string[][] =>
  line.keyboard.map((row) => row.map((button) => button.text));

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Сообщения человека, текст которых содержит `words`. */
const linesWith = (person: SchoolPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

/** Первое сообщение с `text` у человека — после покоя мира. */
const arrived = async (
  world: SchoolWorld,
  person: SchoolPerson,
  text: string,
): Promise<BotChatLine> => {
  await world.settled();
  const [line] = linesWith(person, text);
  if (line === undefined) throw new Error(`нет «${text}»`);
  return line;
};

/** «▶️ К задаче» на сообщении «Новой задачи»: карточка задачи. */
const toCase = (person: SchoolPerson, line: BotChatLine) =>
  person.pressIn(line.text, TO_TASK);

/** Задачи вида `kind` потока 2 — и закрытые тоже. */
const tasksOf = (world: SchoolWorld, kind: string) =>
  streamTasksOf(world.core.app, STREAM, kind);

/** Чем кончились дела круга: ментора и студента. */
const statesOf = async (world: SchoolWorld, kind: string) =>
  (await tasksOf(world, kind)).map(({ state }) => state).sort();

/** Что сказано в круге: слова каждого, кто ответил. */
const saidIn = async (world: SchoolWorld) => {
  const round = await new ReviewRounds(world.core.app).of(ENDED);
  return round?.answers?.flatMap(({ said }) => said) ?? [];
};

/** Срок круга вышел: polis его закрыл, вести доставлены. */
const passTerm = async (world: SchoolWorld) => {
  world.core.setNow(
    world.core.now() + REVIEW_WINDOW_DAYS.streamFate * DAY + 60 * 60 * 1000,
  );
  await new ReviewRounds(world.core.app).closeDue();
  await world.settled();
};

/** Андрей отмечает шаг `stepId` в занятии — от своего имени. */
const completeStep = async (world: SchoolWorld, stepId: string) => {
  await startSession(world.core.app, {
    studentTelegramId: ANDREY_TG,
    streamId: STREAM,
    studentId: RECORD,
  });
  expectOk(
    await world.core.app.apiApp.dispatch(
      StreamModuleDef,
      CompleteStepUcDef.command({
        studentId: RECORD,
        streamId: STREAM,
        stepId,
      }),
      await world.core.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );
};

/** Андрей проходит всю программу модуля шаг за шагом. */
const finishProgram = async (world: SchoolWorld) => {
  for (const stepId of PROGRAM_STEPS) await completeStep(world, stepId);
};

/**
 * Программа Андрея пройдена, ментор поставил итог «пройден» мимо беседы.
 * Итог — после покоя мира: иначе под нагрузкой реакция «прошёл программу»
 * открывает ментору «Пора поставить итог» уже после итога, и задача висит.
 */
const finishWithOutcome = async (world: SchoolWorld) => {
  await finishProgram(world);
  await world.settled();
  await completeStudent(world.core.app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM,
    studentId: RECORD,
    outcome: 'advanced',
  });
};

describe('итог из задачи «Пора поставить итог» (мир бота)', () => {
  let world: SchoolWorld;
  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-due-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-1. последний шаг — ментору одна «Новая задача» (без «прошёл программу») → карточка («⏳ Ждёт») → «🏁 Поставить итог» → «✅ Пройден» → «Да» → «На мне» с заметкой итога, задачи итога нет; Андрею «Итог по модулю» со строкой об отзыве', async () => {
    await finishProgram(world);
    const line = await arrived(world, mentor(), OUTCOME_CASE);

    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(1);
    expect(line.text).toBe(OUTCOME_CASE);
    expect(linesWith(mentor(), OLD_FINISHED)).toEqual([]);

    await toCase(mentor(), line);
    const card = mentor().last();
    expect(card.text).toContain(OUTCOME_HEAD);
    expect(card.text).toContain('⏳ Ждёт:');

    await mentor().press(SET_OUTCOME);
    expect(labelsOf(mentor().last())).toContain(ADVANCED);
    await mentor().press(ADVANCED);
    const confirm = mentor().place();
    await mentor().press(YES);

    // Ответ на «Да» — правка того же сообщения; последним в чате может быть
    // «Новая задача: отзыв о студенте» — реакция на тот же итог.
    const answer = mentor()
      .lines()
      .find((l) => l.message_id === confirm.message_id);
    expect(answer?.text).toContain(OUTCOME_SET);
    expect(answer?.text).not.toContain(OUTCOME_HEAD);
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([ended]);
    expect(await tasksOf(world, outcomeDue)).toMatchObject([
      { key: RECORD, state: 'done' },
    ]);

    const outcome = await arrived(world, andrey(), STUDY_OUTCOME);
    expect(linesWith(andrey(), STUDY_OUTCOME)).toHaveLength(1);
    expect(outcome.text).toContain(REVIEW_LINE);
  });
});

describe('отзывы задачами после итога (мир бота)', () => {
  let world: SchoolWorld;
  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-reviews-e2e');
    await finishWithOutcome(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-2. ментору одна «Новая задача» об отзыве → карточка → окно → ввод → окно «ещё не отправлен» → «✅ Готово» — «Отправлено»; дело ментора done, дело Андрея открыто', async () => {
    const line = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    expect(linesWith(mentor(), MENTOR_REVIEW_CASE)).toHaveLength(1);

    await toCase(mentor(), line);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);

    await mentor().press(WRITE_REVIEW);
    expect(labelsOf(mentor().last())).not.toContain(DONE);
    await mentor().press(TO_ANDREY);
    expect(mentor().last().text).toContain('✍️ Отзыв');
    await mentor().say(REVIEW_TEXT);

    expect(mentor().last().text).toContain(DRAFT);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([ended]);
    await mentor().press(DONE);
    expect(mentor().last().text).toContain(SENT);
    expect(labelsOf(mentor().last())).not.toContain(`✅ ${TO_ANDREY}`);
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([]);
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([ended]);
    expect(await statesOf(world, ended)).toEqual(['done', 'open']);
  });

  test('Е-3. Андрею одна «Новая задача» об отзывах → карточка «Написано: 0 из 3» → окно → ментору → текст → окно с черновиком → «Назад» — карточка «Написано: 1 из 3», ещё не отправлен; «Готово» — дела Андрея нет, дело ментора открыто', async () => {
    const line = await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    expect(linesWith(andrey(), NEW_CASE)).toHaveLength(1);

    await toCase(andrey(), line);
    expect(andrey().last().text).toContain(writtenOf(0));

    await andrey().press(WRITE_REVIEW);
    expect(andrey().last().text).toContain(CAMPAIGN_ASK);
    await andrey().press(TO_MENTOR);
    await andrey().say(REVIEW_TEXT);

    expect(andrey().last().text).toContain(DRAFT);
    expect(andrey().last().text).toContain(CAMPAIGN_ASK);
    expect(labelsOf(andrey().last())).toContain(`✅ ${TO_MENTOR}`);

    await andrey().press(BACK);
    expect(andrey().last().text).toContain(DRAFT);
    expect(andrey().last().text).toContain(writtenOf(1));
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([ended]);

    await andrey().press(WRITE_REVIEW);
    await andrey().press(DONE);

    expect(andrey().last().text).toContain(SENT);
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([ended]);
  });

  test('Е-5. срок вышел: карточек отзывов нет, дела expired, каждому одно «Окно закрылось»; «Новая задача» одна — «поток можно завершить»; «✍️ Написать отзыв» на лежащей карточке — ответ без записи', async () => {
    const line = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    await toCase(mentor(), line);
    const card = mentor().last();
    const cases = linesWith(mentor(), NEW_CASE).length;
    const said = [mentor(), andrey()].map((it) => it.lines().length);

    await passTerm(world);

    expect(await statesOf(world, ended)).toEqual(['expired', 'expired']);
    // Об одном окне — одно: второе ментору говорит уже о потоке
    expect(
      [mentor(), andrey()].map((it, i) => it.lines().length - (said[i] ?? 0)),
    ).toEqual([2, 1]);
    for (const person of [mentor(), andrey()]) {
      expect(linesWith(person, WINDOW_MISSED)).toHaveLength(1);
      await person.say('/tasks');
      expect(person.last().text).not.toContain('✍️ Написано');
    }
    // Держали одни отзывы: их дела закрыты — поток можно завершить
    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(cases + 1);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      completable,
    ]);

    const lines = mentor().lines().length;
    const answer = await OpenSchoolWorld.tap(
      world,
      mentor(),
      OpenSchoolWorld.buttonData(card, WRITE_REVIEW),
      card.message_id,
    );
    // Карточка — прошлое сообщение: после `/tasks` живой экран другой. Живую
    // карточку держит Е-8.
    expect(answer).toBe(STALE_ANSWER);
    expect(mentor().lines()).toHaveLength(lines);
    expect(await saidIn(world)).toEqual([]);
  });

  test('Е-8. живые карточки отзывов, срок вышел: «✍️ Написать отзыв» Андрея и ментора — «⌛ Окно отзывов уже закрыто.» с [[Назад]], отзывов нет', async () => {
    const mentorLine = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    const andreyLine = await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    await toCase(andrey(), andreyLine);
    expect(andrey().last().text).toContain(writtenOf(0));
    await toCase(mentor(), mentorLine);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);

    await passTerm(world);

    // Живое место обоих — сообщение о закрытом окне: карточка выше.
    await andrey().pressIn(writtenOf(0), WRITE_REVIEW);
    await mentor().pressIn(MENTOR_REVIEW_HEAD, WRITE_REVIEW);
    for (const person of [andrey(), mentor()]) {
      expect(person.answer()).not.toBe(STALE_ANSWER);
      expect(person.last().text).toContain(WINDOW_CLOSED);
      expect(rowsOf(person.last())).toEqual([[BACK]]);
    }
    expect(await saidIn(world)).toEqual([]);
  });
});

describe('уход и возврат: задачи окна «ушёл» (мир бота)', () => {
  let world: SchoolWorld;
  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-reviews-left-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-4. Андрей покидает учёбу → Андрею «напиши отзыв ментору», ментору «отзыв о студенте» (карточка — «покинул учёбу»); ментор возвращает Андрея → оба дела cancelled, карточек нет, круг закрыт', async () => {
    await dropStudent(world.core.app, {
      studentTelegramId: ANDREY_TG,
      streamId: STREAM,
      studentId: RECORD,
    });
    await arrived(world, andrey(), ANDREY_LEFT_CASE);
    const line = await arrived(world, mentor(), MENTOR_REVIEW_CASE);

    await toCase(mentor(), line);
    expect(mentor().last().text).toContain(MENTOR_LEFT_HEAD);

    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        ReinstateStudentUcDef.command({ streamId: STREAM, studentId: RECORD }),
        await world.core.app.userByTelegramId(MENTOR_TG),
        testTrace(),
      ),
    );

    await world.settled();
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([]);
    expect(await statesOf(world, left)).toEqual(['cancelled', 'cancelled']);
    const round = await new ReviewRounds(world.core.app).of(LEFT);
    expect(round?.closed).toMatchObject({ by: 'app' });
  });
});

describe('сверки после перезапуска не повторяют «Новую задачу» (мир бота)', () => {
  let world: SchoolWorld;
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-reviews-release-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-6. ждущий итога и живое окно → перезапуск со сверками — дела отзывов и итога открыты, второй «Новой задачи» нет, «📋 На мне (2)» у ментора', async () => {
    // Запись Марины в мире уже с итогом: возвращаем её в учёбу, итог — заново.
    await makeStudentActive(world.core.app, MARINA_RECORD);
    await finishProgram(world);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM,
      studentId: MARINA_RECORD,
      outcome: 'advanced',
    });
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      ended,
      outcomeDue,
    ]);
    expect(await openTaskKinds(world.core.app, MARINA_TG)).toEqual([ended]);
    const cases = (person: SchoolPerson) => linesWith(person, NEW_CASE).length;
    const before = [cases(mentor()), cases(world.person('marina'))];

    await world.restart();
    expectOk(
      await world.core.app.runJob(StreamModuleDef, SyncStudentTasksJobDef),
    );
    expectOk(
      await world.core.app.runJob(PeerReviewModuleDef, OpenMissedRoundsJobDef),
    );
    await world.settled();

    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      ended,
      outcomeDue,
    ]);
    expect(await openTaskKinds(world.core.app, MARINA_TG)).toEqual([ended]);
    expect([cases(mentor()), cases(world.person('marina'))]).toEqual(before);
    await mentor().say('/start');
    expect(labelsOf(mentor().last())).toContain(`${TASKS} (2)`);
  });
});

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: SchoolWorld, tg: number): string =>
  join(
    `${world.core.app.fixtures.dbDir}/${OPEN_SCHOOL_BOT_CONVERSATIONS}`,
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

/** Снимок беседы: ссылки кнопок — как их пишет беседа. */
type Snapshot = {
  refs: { ref: string; kind: string; label: string }[];
};

describe('лежащие ссылки прежних уведомлений (мир бота)', () => {
  let world: SchoolWorld;
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-reviews-old-links-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /**
   * Кнопка сообщения `line` в снимке беседы ментора становится ссылкой
   * прежнего уведомления: адрес экрана и подпись, как их писала беседа.
   */
  const oldLink = async (
    line: BotChatLine,
    screen: string,
    params: Record<string, string>,
    label: string,
  ): Promise<void> => {
    const button = OpenSchoolWorld.buttonData(line, TO_TASK);
    await world.restart();
    const file = conversationFile(world, MENTOR_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    const index = snapshot.refs.findIndex((ref) => ref.ref === button);
    if (index < 0) throw new Error('в снимке нет кнопки уведомления');
    snapshot.refs[index] = {
      ref: button,
      kind: 'open',
      address: { screen, params },
      label,
    } as Snapshot['refs'][number];
    await Bun.write(file, JSON.stringify(snapshot));
    await world.restart();
  };

  test('Е-7. ссылка прежнего «Студент прошёл программу» — прогресс студента; ссылка прежнего «Окно отзывов» — слова о прежней кнопке и «Мои отзывы»', async () => {
    await finishProgram(world);
    const line = await arrived(world, mentor(), OUTCOME_CASE);
    await oldLink(
      line,
      'openSchoolUi/learning/studyProgress',
      { studentId: RECORD },
      '📊 Прогресс студента',
    );

    await mentor().pressIn(line.text, TO_TASK);
    expect(mentor().last().text).toContain('Андрей');
    expect(mentor().last().text).toContain('JS Core — Поток 2');

    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM,
      studentId: RECORD,
      outcome: 'advanced',
    });
    const review = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    await oldLink(
      review,
      'openSchoolUi/peer-review/reviewCampaign',
      { campaignId: testUuid('прежнее окно') },
      'Окно отзывов',
    );

    await mentor().pressIn(review.text, TO_TASK);
    expect(mentor().last().text).toContain(OLD_WINDOW);
    await mentor().press(TO_HUB);
    expect(mentor().last().text).toContain(HUB_TITLE);
  });
});
