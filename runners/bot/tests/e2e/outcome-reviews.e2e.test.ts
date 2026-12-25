import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import {
  CreateReviewUcDef,
  GetCampaignRecipientsUcDef,
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review/contract';
import {
  CompleteStepUcDef,
  ReinstateStudentUcDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { JsonFile } from 'dmg-core/app';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../../src/ui/open-school-bot.const';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { openTaskKinds } from '../helpers/open-task-kinds';
import {
  completeStudent,
  dropStudent,
  makeStudentActive,
  startSession,
} from '../helpers/student-fate';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Итог и отзывы задачами «Моих задач» на боевой сборке бота (мир
// `core-education`). Путь человека сквозь сборку: событие потоков или
// отзывов → реакция открывает задачу → «📋 Новая задача» (строка — `notice`
// вклада) → «▶️ К задаче» → карточка задачи → сторис владельца (экран итога,
// ввод отзыва, окно отзывов) → назад в «Мои задачи» → задача закрывает
// реакция или сверка.
// - Е-1: последний шаг Андрея → ментору задача «Пора поставить итог» → итог →
//   «Мои задачи» с заметкой; Андрею «Итог по модулю» со строкой об отзыве;
// - Е-2: ментору задача «Отзыв о подопечном» → ввод → назад, задача `done`;
// - Е-3: Андрею задача «Отзывы после потока» → окно → адресат → назад в окно →
//   «Назад» — задача с новым «Написано»; написано всем — задачи нет;
// - Е-4: уход Андрея → обе задачи окна «ушёл»; возврат — задачи `cancelled`;
// - Е-5: окно закрылось — карточек нет сразу, утренняя сводка задач — задачи
//   `expired` (по сроку задачи; сверка отзывов истёкших не закрывает);
// - Е-6: выпуск — сверки при старте заводят задачи тихо;
// - Е-7: ссылки лежащих «Студент прошёл программу» и «Окно отзывов»;
// - Е-8: кнопка живой карточки отзывов после закрытия окна — текст окна.
// Утренняя сводка — `runJob` задания задач, как и сверка.
// Граница: тексты карточек дословно — тесты кода вкладов и снимки; таблица
// закрытия задач — реакции и сверка отзывов (домен); «Новая задача» по виду —
// `tasks.e2e.test.ts`; права записи отзыва — политика `createReview`.
// Сверка при старте — `runJob` после `world.restart()`: перезапуск мира
// пересобирает процесс бота, задания модулей в мире по расписанию не идут.

/** Сообщение о закрытом окне без отзыва (SC-6, шаг 3) — начало; текст держит снимок. */
const WINDOW_MISSED = '📋 Окно отзывов по потоку';
const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const MARINA_TG = 1007; // «Марина» — запись потока 2 (`f1f1…`)
const MENTOR_USER = '44444444-4444-4444-4444-444444444444';
const MARINA_USER = '77777777-7777-4777-8777-777777777777';
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
const MARINA_RECORD = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';
/** Окно «завершил» Андрея из мира (`camp-live-passed`). */
const ANDREY_WINDOW = 'c1a11111-1111-4111-8111-111111111111';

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
const TASKS = '📋 Мои задачи';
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
  '📋 Новая задача: отзыв о подопечном — Андрей, окно закроется через 7 дн.';
const MENTOR_REVIEW_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: модуль пройден';
const WRITE_REVIEW = '✍️ Написать отзыв';
const SENT = '✅ Отзыв отправлен';
const NOTIFIED = 'Адресату пришло уведомление.';

const ANDREY_REVIEWS_CASE =
  '📋 Новая задача: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзывы, окно закроется через 7 дн.';
const ANDREY_LEFT_CASE =
  '📋 Новая задача: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзыв ментору, окно закроется через 7 дн.';
const MENTOR_LEFT_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: студент покинул учёбу';
const WRITE_REVIEWS = '✍️ Написать отзыв';
/** Счётчик карточки отзывов Андрея: написано `done` из трёх адресатов мира. */
const writtenOf = (done: number) => `✍️ Написано: ${done} из 3`;
const TO_MENTOR = 'Ментор — Алексей';
/** Вопрос окна отзывов: по нему видно, что открыто окно. */
const CAMPAIGN_ASK = 'О ком расскажешь?';
const OLD_INVITE = 'Отзывы по потоку';
const WINDOW_CLOSED = '⌛ Возможность написать отзыв уже закрыта.';
/** Ответ бота на кнопку прошлого сообщения (`OPEN_SCHOOL_BOT_STALE_ANSWER`). */
const STALE_ANSWER = 'Кнопка устарела.';

const REVIEW_TEXT = 'Андрей разбирался в задачах сам и помогал другим.';

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;
// Поток мира после итога Андрея никого больше не учит — у ментора задача
// «поток можно завершить» (п5 Ф2); его ветки — свои тесты.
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

/** Запись задачи, как её хранит модуль задач. */
type TaskRow = {
  kind: string;
  key: string;
  status: string;
  outcome?: string;
};

/** Задачи вида `kind` по файлу модуля задач мира — и закрытые тоже. */
const tasksOf = async (
  world: SchoolWorld,
  kind: string,
): Promise<TaskRow[]> => {
  const rows = (await new JsonFile(
    join(world.core.app.fixtures.dbDir, DATA_FILES.task),
  ).read()) as TaskRow[] | undefined;
  return (rows ?? []).filter((row) => row.kind === kind);
};

/** Записи отзывов окна `campaignId` по файлу отзывов мира. */
const reviewsIn = async (world: SchoolWorld, campaignId: string) => {
  const rows = (await new JsonFile(
    world.core.app.fixtures.peerReview.reviews,
  ).read()) as { campaignId: string }[] | undefined;
  return (rows ?? []).filter((row) => row.campaignId === campaignId);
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
 * Мир даёт Андрею, который ещё учится, окно «завершил» (`camp-live-passed`):
 * окно той же судьбы второй раз не открывается. Чтобы итог открыл окно и
 * задачи, окно мира убирается из временной копии стенда.
 */
const forgetAndreyWindow = async (world: SchoolWorld) => {
  const file = new JsonFile(world.core.app.fixtures.peerReview.campaigns);
  const rows = (await file.read()) as { uuid: string }[];
  await file.write(rows.filter((row) => row.uuid !== ANDREY_WINDOW));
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

/** Окно отзывов Андрея: идентификатор кампании по задаче вида `kind`. */
const campaignIdOf = async (world: SchoolWorld, kind: string) => {
  await world.settled();
  const [row] = await tasksOf(world, kind);
  if (row === undefined) throw new Error(`нет задачи ${kind}`);
  return row.key;
};

/** Отзыв Андрея адресату `recipientId` мимо беседы. */
const reviewTo = async (
  world: SchoolWorld,
  campaignId: string,
  recipientId: string,
) =>
  expectOk(
    await world.core.app.apiApp.dispatch(
      PeerReviewModuleDef,
      CreateReviewUcDef.command({ campaignId, recipientId, text: REVIEW_TEXT }),
      await world.core.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );

describe('итог из задачи «Пора поставить итог» (мир бота)', () => {
  let world: SchoolWorld;
  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('outcome-due-e2e');
    await forgetAndreyWindow(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-1. последний шаг — ментору одно «Новая задача» (без «прошёл программу») → карточка («⏳ Ждёт») → «🏁 Поставить итог» → «✅ Пройден» → «Да» → «Мои задачи» с заметкой итога, задачи итога нет; Андрею «Итог по модулю» со строкой об отзыве', async () => {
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
    // «Новая задача: отзыв о подопечном» — реакция на тот же итог.
    const answer = mentor()
      .lines()
      .find((l) => l.message_id === confirm.message_id);
    expect(answer?.text).toContain(OUTCOME_SET);
    expect(answer?.text).not.toContain(OUTCOME_HEAD);
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
      completable,
    ]);
    expect(await tasksOf(world, outcomeDue)).toMatchObject([
      { key: RECORD, status: 'closed', outcome: 'done' },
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
    await forgetAndreyWindow(world);
    await finishWithOutcome(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-2. ментору одно «Новая задача» об отзыве → карточка → «✍️ Написать отзыв» → ввод → текст → «Мои задачи» с «Отзыв отправлен», задачи нет; задача done, задача Андрея открыта', async () => {
    const line = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    expect(linesWith(mentor(), MENTOR_REVIEW_CASE)).toHaveLength(1);
    expect(linesWith(mentor(), OLD_INVITE)).toEqual([]);

    await toCase(mentor(), line);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);

    await mentor().press(WRITE_REVIEW);
    expect(mentor().last().text).toContain('✍️ Отзыв');
    await mentor().say(REVIEW_TEXT);

    const after = mentor().last().text;
    expect(after).toContain(SENT);
    expect(after).toContain(NOTIFIED);
    expect(after).not.toContain(MENTOR_REVIEW_HEAD);
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      completable,
    ]);
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'done' },
    ]);
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([
      subjectReviews,
    ]);
  });

  test('Е-3. Андрею одно «Новая задача» об отзывах → карточка «Написано: 0 из 3» → окно → ментору → текст → окно с заметкой → «Назад» — задача «Написано: 1 из 3»; задача ментора не закрыта; написано всем — задачи нет', async () => {
    const line = await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    expect(linesWith(andrey(), NEW_CASE)).toHaveLength(1);

    await toCase(andrey(), line);
    expect(andrey().last().text).toContain(writtenOf(0));

    await andrey().press(WRITE_REVIEWS);
    expect(andrey().last().text).toContain(CAMPAIGN_ASK);
    await andrey().press(TO_MENTOR);
    await andrey().say(REVIEW_TEXT);

    expect(andrey().last().text).toContain(SENT);
    expect(andrey().last().text).toContain(CAMPAIGN_ASK);
    expect(labelsOf(andrey().last())).toContain(`✅ ${TO_MENTOR}`);

    await andrey().press(BACK);
    expect(andrey().last().text).toContain(writtenOf(1));
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
      completable,
    ]);

    const campaignId = await campaignIdOf(world, subjectReviews);
    await reviewTo(world, campaignId, MARINA_USER);
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([
      subjectReviews,
    ]);
    await reviewTo(world, campaignId, await thirdRecipient(world, campaignId));

    await world.settled();
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'done' },
    ]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
      completable,
    ]);
  });

  test('Е-5. окно закрылось: карточек отзывов нет сразу, задачи открыты, но не в «Моих задачах»; утренняя сводка после старта — обе expired, «Новой задачи» нет; «✍️ Написать отзыв» на лежащей карточке — ответ без записи', async () => {
    const line = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    await toCase(mentor(), line);
    const card = mentor().last();

    world.core.setNow(world.core.now() + 7 * DAY + 60 * 60 * 1000);

    await mentor().say('/tasks');
    expect(mentor().last().text).not.toContain(MENTOR_REVIEW_HEAD);
    await andrey().say('/tasks');
    expect(andrey().last().text).not.toContain('✍️ Написано');
    // Задача ещё открыта до прогона, но в «Моих задачах» её уже нет (К-7).
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      completable,
    ]);
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'open' },
    ]);

    const cases = linesWith(mentor(), NEW_CASE).length;
    await world.restart();
    expectOk(await world.core.app.runJob(TaskModuleDef, RemindTasksJobDef));
    await world.settled();

    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);
    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(cases);

    const lines = mentor().lines().length;
    const answer = await OpenSchoolWorld.tap(
      world,
      mentor(),
      OpenSchoolWorld.buttonData(card, WRITE_REVIEW),
      card.message_id,
    );
    // Карточка — прошлое сообщение: после `/tasks` живой экран другой. Ответ
    // продукта на кнопку прошлого сообщения (`OPEN_SCHOOL_BOT_STALE_ANSWER` бота), новых
    // сообщений нет, отзыв не записан. Живую карточку держит Е-8.
    expect(answer).toBe(STALE_ANSWER);
    expect(mentor().lines()).toHaveLength(lines);
    expect(
      await reviewsIn(world, await campaignIdOf(world, mentorReview)),
    ).toEqual([]);
  });

  test('Е-8. живые карточки отзывов, окно закрылось и утренняя сводка прошла: «✍️ Написать отзыв» Андрея и ментора — «⌛ …уже закрыта» с [[Назад]], отзывов нет', async () => {
    const mentorLine = await arrived(world, mentor(), MENTOR_REVIEW_CASE);
    const andreyLine = await arrived(world, andrey(), ANDREY_REVIEWS_CASE);
    await toCase(andrey(), andreyLine);
    expect(andrey().last().text).toContain(writtenOf(0));
    await toCase(mentor(), mentorLine);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);

    world.core.setNow(world.core.now() + 7 * DAY + 60 * 60 * 1000);
    expectOk(await world.core.app.runJob(TaskModuleDef, RemindTasksJobDef));
    // Прогон шлёт сообщения о закрытом окне — ждём покоя до нажатий. Оба не
    // написали — каждому по одному (ревью Ф2, V1: окно не пишется, гонки нет).
    await world.settled();
    expect(linesWith(andrey(), WINDOW_MISSED)).toHaveLength(1);
    expect(linesWith(mentor(), WINDOW_MISSED)).toHaveLength(1);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);

    await andrey().press(WRITE_REVIEWS);
    expect(andrey().answer()).not.toBe(STALE_ANSWER);
    expect(andrey().last().text).toContain(WINDOW_CLOSED);
    expect(rowsOf(andrey().last())).toEqual([[BACK]]);

    // Живое место ментора — сообщение о закрытом окне: карточка выше.
    await mentor().pressIn(MENTOR_REVIEW_HEAD, WRITE_REVIEW);
    expect(mentor().answer()).not.toBe(STALE_ANSWER);
    expect(mentor().last().text).toContain(WINDOW_CLOSED);
    expect(rowsOf(mentor().last())).toEqual([[BACK]]);

    for (const kind of [subjectReviews, mentorReview]) {
      expect(await reviewsIn(world, await campaignIdOf(world, kind))).toEqual(
        [],
      );
    }
  });
});

/** Адресат Андрея в окне, кроме ментора и Марины: по адресатам окна. */
async function thirdRecipient(
  world: SchoolWorld,
  campaignId: string,
): Promise<string> {
  const skip = [MENTOR_USER, MARINA_USER];
  const view = expectOk(
    await world.core.app.apiApp.dispatch(
      PeerReviewModuleDef,
      GetCampaignRecipientsUcDef.command({ campaignId }),
      await world.core.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );
  const other = view.recipients.find((item) => !skip.includes(item.userId));
  if (other === undefined) throw new Error('нет третьего адресата');
  return other.userId;
}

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

  test('Е-4. Андрей покидает учёбу → Андрею «напиши отзыв ментору», ментору «отзыв о подопечном» (карточка — «покинул учёбу»); ментор возвращает Андрея → обе задачи cancelled, карточек нет', async () => {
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
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'cancelled' },
    ]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'cancelled' },
    ]);
  });
});

describe('выпуск: сверки при старте заводят задачи тихо (мир бота)', () => {
  let world: SchoolWorld;
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    // Окна отзывов самого мира (до `T+5d`) уже закрыты: живое окно — только то,
    // что открыл тест, иначе сверка заведёт задачи и по окнам мира.
    world = await OpenSchoolWorld.create('outcome-reviews-release-e2e', {
      at: CORE_EDUCATION_ANCHOR.getTime() + 6 * DAY,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-6. ждущий итога и живое окно без задач → перезапуск со сверками — задачи трёх видов открыты, «Новой задачи» нет, «📋 Мои задачи (2)» у ментора', async () => {
    await finishProgram(world);
    // Запись Марины в мире уже с итогом: возвращаем её в учёбу, итог — заново.
    await makeStudentActive(world.core.app, MARINA_RECORD);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM,
      studentId: MARINA_RECORD,
      outcome: 'advanced',
    });
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
      outcomeDue,
    ]);
    expect(await openTaskKinds(world.core.app, MARINA_TG)).toEqual([
      subjectReviews,
    ]);
    const cases = (person: SchoolPerson) => linesWith(person, NEW_CASE).length;
    const before = [cases(mentor()), cases(world.person('marina'))];
    await new JsonFile(
      join(world.core.app.fixtures.dbDir, DATA_FILES.task),
    ).write([]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([]);

    await world.restart();
    expectOk(
      await world.core.app.runJob(StreamModuleDef, SyncStudentTasksJobDef),
    );
    expectOk(
      await world.core.app.runJob(PeerReviewModuleDef, SyncReviewTasksJobDef),
    );
    await world.settled();

    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
      outcomeDue,
    ]);
    expect(await openTaskKinds(world.core.app, MARINA_TG)).toEqual([
      subjectReviews,
    ]);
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
    await forgetAndreyWindow(world);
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

  test('Е-7. ссылка прежнего «Студент прошёл программу» — прогресс студента; ссылка прежнего «Окно отзывов» — окно отзывов (имена экранов прежние)', async () => {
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
    const campaignId = await campaignIdOf(world, mentorReview);
    await oldLink(
      review,
      'openSchoolUi/peer-review/reviewCampaign',
      { campaignId },
      'Окно отзывов',
    );

    await mentor().pressIn(review.text, TO_TASK);
    expect(mentor().last().text).toContain(CAMPAIGN_ASK);
    expect(labelsOf(mentor().last())).toContain('Студент — Андрей');
  });
});
