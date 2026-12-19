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
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import { openTaskKinds, settledTaskKinds } from '../helpers/open-task-kinds';
import {
  completeStudent,
  dropStudent,
  makeStudentActive,
  startSession,
} from '../helpers/student-fate';
import type { TestClock } from '../helpers/test-clock';
import { waitUntil } from '../helpers/wait-until';

// Итог и отзывы делами «Моих задач» на боевой сборке бота (мир
// `core-education`). Путь человека сквозь сборку: событие потоков или
// отзывов → реакция открывает задачу → «📋 Новое дело» (строка — `notice`
// вклада) → «▶️ К задаче» → карточка дела → сторис владельца (экран итога,
// ввод отзыва, окно отзывов) → назад в «Мои задачи» → дело закрывает
// реакция или сверка.
// - Е-1: последний шаг Андрея → ментору дело «Пора поставить итог» → итог →
//   «Мои задачи» с заметкой; Андрею «Итог по модулю» со строкой об отзыве;
// - Е-2: ментору дело «Отзыв о подопечном» → ввод → назад, задача `done`;
// - Е-3: Андрею дело «Отзывы после потока» → окно → адресат → назад в окно →
//   «Назад» — дело с новым «Написано»; написано всем — дела нет;
// - Е-4: уход Андрея → оба дела окна «ушёл»; возврат — задачи `cancelled`;
// - Е-5: окно закрылось — карточек нет сразу, утренняя сводка задач — задачи
//   `expired` (по сроку дела; сверка отзывов истёкших не закрывает);
// - Е-6: выпуск — сверки при старте заводят дела тихо;
// - Е-7: ссылки лежащих «Студент прошёл программу» и «Окно отзывов»;
// - Е-8: кнопка живой карточки отзывов после закрытия окна — текст окна.
// Утренняя сводка — `runJob` задания задач, как и сверка.
// Граница: тексты карточек дословно — тесты кода вкладов и снимки; таблица
// закрытия задач — реакции и сверка отзывов (домен); «Новое дело» по виду —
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
const NEW_CASE = '📋 Новое дело';
const TO_TASK = '▶️ К задаче';
const TASKS = '📋 Мои задачи';
const BACK = 'Назад';
const YES = 'Да';

const OUTCOME_CASE = '📋 Новое дело: Андрей ждёт итога — программа пройдена.';
const OLD_FINISHED = 'прошёл программу';
const OUTCOME_HEAD =
  '🏁 Андрей ждёт итога: программа модуля в потоке «JS Core — Поток 2» пройдена';
const SET_OUTCOME = '🏁 Поставить итог';
const ADVANCED = '✅ Пройден';
const OUTCOME_SET = '✅ Итог поставлен: Андрей — модуль пройден.';
const STUDY_OUTCOME = '🎓 Итог по модулю';
const REVIEW_LINE = '✍️ Ментор может написать отзыв о твоей учёбе';

const MENTOR_REVIEW_CASE =
  '📋 Новое дело: отзыв о подопечном — Андрей, окно закроется через 7 дн.';
const MENTOR_REVIEW_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: модуль пройден';
const WRITE_REVIEW = '✍️ Написать отзыв';
const SENT = '✅ Отзыв отправлен';
const NOTIFIED = 'Адресату пришло уведомление.';

const ANDREY_REVIEWS_CASE =
  '📋 Новое дело: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзывы, окно закроется через 7 дн.';
const ANDREY_LEFT_CASE =
  '📋 Новое дело: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзыв ментору, окно закроется через 7 дн.';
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
// Поток мира после итога Андрея никого больше не учит — у ментора дело
// «поток можно завершить» (п5 Ф2); его ветки — свои тесты.
const { outcomeDue, completable } = STREAM_TASK_KINDS;

/** Ряды клавиатуры сообщения: подписи кнопок по рядам. */
const rowsOf = (line: BotChatLine): string[][] =>
  line.keyboard.map((row) => row.map((button) => button.text));

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Сообщения человека, текст которых содержит `words`. */
const linesWith = (person: BotPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

/** Ждёт сообщение с `text` у человека и покоя мира после; возвращает первое такое. */
const arrived = async (
  person: BotPerson,
  text: string,
): Promise<BotChatLine> => {
  await waitUntil(() => linesWith(person, text).length > 0);
  await person.world.settled();
  const [line] = linesWith(person, text);
  if (line === undefined) throw new Error(`нет «${text}»`);
  return line;
};

/** «▶️ К задаче» на сообщении «Нового дела»: карточка дела. */
const toCase = (person: BotPerson, line: BotChatLine) =>
  person.tap(buttonData(line, TO_TASK), line.message_id);

function clockOf(world: BotWorld): TestClock {
  const { clock } = world.app;
  if (clock === undefined) throw new Error('у мира нет часов');
  return clock;
}

/** Запись задачи, как её хранит модуль задач. */
type TaskRow = {
  kind: string;
  key: string;
  status: string;
  outcome?: string;
};

/** Задачи вида `kind` по файлу модуля задач мира — и закрытые тоже. */
const tasksOf = async (world: BotWorld, kind: string): Promise<TaskRow[]> => {
  const rows = (await new JsonFile(
    join(world.dbDir, DATA_FILES.task),
  ).read()) as TaskRow[] | undefined;
  return (rows ?? []).filter((row) => row.kind === kind);
};

/** Записи отзывов окна `campaignId` по файлу отзывов мира. */
const reviewsIn = async (world: BotWorld, campaignId: string) => {
  const rows = (await new JsonFile(
    world.app.fixtures.peerReview.reviews,
  ).read()) as { campaignId: string }[] | undefined;
  return (rows ?? []).filter((row) => row.campaignId === campaignId);
};

/** Андрей отмечает шаг `stepId` в занятии — от своего имени. */
const completeStep = async (world: BotWorld, stepId: string) => {
  await startSession(world.app, {
    studentTelegramId: ANDREY_TG,
    streamId: STREAM,
    studentId: RECORD,
  });
  expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      CompleteStepUcDef.command({
        studentId: RECORD,
        streamId: STREAM,
        stepId,
      }),
      await world.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );
};

/** Андрей проходит всю программу модуля шаг за шагом. */
const finishProgram = async (world: BotWorld) => {
  for (const stepId of PROGRAM_STEPS) await completeStep(world, stepId);
};

/**
 * Мир даёт Андрею, который ещё учится, окно «завершил» (`camp-live-passed`):
 * окно той же судьбы второй раз не открывается. Чтобы итог открыл окно и
 * дела, окно мира убирается из временной копии стенда.
 */
const forgetAndreyWindow = async (world: BotWorld) => {
  const file = new JsonFile(world.app.fixtures.peerReview.campaigns);
  const rows = (await file.read()) as { uuid: string }[];
  await file.write(rows.filter((row) => row.uuid !== ANDREY_WINDOW));
};

/**
 * Программа Андрея пройдена, ментор поставил итог «пройден» мимо беседы.
 * Итог — после покоя мира: иначе под нагрузкой реакция «прошёл программу»
 * открывает ментору «Пора поставить итог» уже после итога, и дело висит.
 */
const finishWithOutcome = async (world: BotWorld) => {
  await finishProgram(world);
  await world.settled();
  await completeStudent(world.app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM,
    studentId: RECORD,
    outcome: 'advanced',
  });
};

/** Окно отзывов Андрея: идентификатор кампании по задаче вида `kind`. */
const campaignIdOf = async (world: BotWorld, kind: string) => {
  await waitUntil(async () => (await tasksOf(world, kind)).length > 0);
  const [row] = await tasksOf(world, kind);
  if (row === undefined) throw new Error(`нет задачи ${kind}`);
  return row.key;
};

/** Отзыв Андрея адресату `recipientId` мимо беседы. */
const reviewTo = async (
  world: BotWorld,
  campaignId: string,
  recipientId: string,
) =>
  expectOk(
    await world.app.apiApp.dispatch(
      PeerReviewModuleDef,
      CreateReviewUcDef.command({ campaignId, recipientId, text: REVIEW_TEXT }),
      await world.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );

describe('итог из дела «Пора поставить итог» (BotWorld)', () => {
  let world: BotWorld;
  const andrey = () => world.person(ANDREY_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('outcome-due-e2e');
    await forgetAndreyWindow(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-1. последний шаг — ментору одно «Новое дело» (без «прошёл программу») → карточка («⏳ Ждёт») → «🏁 Поставить итог» → «✅ Пройден» → «Да» → «Мои задачи» с заметкой итога, дела итога нет; Андрею «Итог по модулю» со строкой об отзыве', async () => {
    await finishProgram(world);
    const line = await arrived(mentor(), OUTCOME_CASE);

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
    const confirm = await mentor().press(YES);

    // Ответ на «Да» — правка того же сообщения; последним в чате может быть
    // «Новое дело: отзыв о подопечном» — реакция на тот же итог.
    const answer = mentor()
      .lines()
      .find((l) => l.message_id === confirm.message_id);
    expect(answer?.text).toContain(OUTCOME_SET);
    expect(answer?.text).not.toContain(OUTCOME_HEAD);
    expect(
      await settledTaskKinds(world.app, MENTOR_TG, [mentorReview, completable]),
    ).toEqual([mentorReview, completable]);
    expect(await tasksOf(world, outcomeDue)).toMatchObject([
      { key: RECORD, status: 'closed', outcome: 'done' },
    ]);

    const outcome = await arrived(andrey(), STUDY_OUTCOME);
    expect(linesWith(andrey(), STUDY_OUTCOME)).toHaveLength(1);
    expect(outcome.text).toContain(REVIEW_LINE);
  });
});

describe('отзывы делами после итога (BotWorld)', () => {
  let world: BotWorld;
  const andrey = () => world.person(ANDREY_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('outcome-reviews-e2e', { clock: {} });
    await forgetAndreyWindow(world);
    await finishWithOutcome(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-2. ментору одно «Новое дело» об отзыве → карточка → «✍️ Написать отзыв» → ввод → текст → «Мои задачи» с «Отзыв отправлен», дела нет; задача done, дело Андрея открыто', async () => {
    const line = await arrived(mentor(), MENTOR_REVIEW_CASE);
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
    expect(await settledTaskKinds(world.app, MENTOR_TG, [completable])).toEqual(
      [completable],
    );
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'done' },
    ]);
    expect(await openTaskKinds(world.app, ANDREY_TG)).toEqual([subjectReviews]);
  });

  test('Е-3. Андрею одно «Новое дело» об отзывах → карточка «Написано: 0 из 3» → окно → ментору → текст → окно с заметкой → «Назад» — дело «Написано: 1 из 3»; дело ментора не закрыто; написано всем — дела нет', async () => {
    const line = await arrived(andrey(), ANDREY_REVIEWS_CASE);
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
    expect(await openTaskKinds(world.app, MENTOR_TG)).toEqual([
      mentorReview,
      completable,
    ]);

    const campaignId = await campaignIdOf(world, subjectReviews);
    await reviewTo(world, campaignId, MARINA_USER);
    expect(await openTaskKinds(world.app, ANDREY_TG)).toEqual([subjectReviews]);
    await reviewTo(world, campaignId, await thirdRecipient(world, campaignId));

    expect(await settledTaskKinds(world.app, ANDREY_TG, [])).toEqual([]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'done' },
    ]);
    expect(await openTaskKinds(world.app, MENTOR_TG)).toEqual([
      mentorReview,
      completable,
    ]);
  });

  test('Е-5. окно закрылось: карточек отзывов нет сразу, задачи открыты, но не в «Моих задачах»; утренняя сводка после старта — обе expired, «Нового дела» нет; «✍️ Написать отзыв» на лежащей карточке — ответ без записи', async () => {
    const line = await arrived(mentor(), MENTOR_REVIEW_CASE);
    await arrived(andrey(), ANDREY_REVIEWS_CASE);
    await toCase(mentor(), line);
    const card = mentor().last();

    clockOf(world).advance(7 * DAY + 60 * 60 * 1000);

    await mentor().say('/tasks');
    expect(mentor().last().text).not.toContain(MENTOR_REVIEW_HEAD);
    await andrey().say('/tasks');
    expect(andrey().last().text).not.toContain('✍️ Написано');
    // Задача ещё открыта до прогона, но в «Моих задачах» её уже нет (К-7).
    expect(await openTaskKinds(world.app, MENTOR_TG)).toEqual([completable]);
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'open' },
    ]);

    const cases = linesWith(mentor(), NEW_CASE).length;
    world = await world.restart();
    expectOk(await world.app.runJob(TaskModuleDef, RemindTasksJobDef));
    await world.settled();

    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'expired' },
    ]);
    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(cases);

    const lines = mentor().lines().length;
    await mentor().tap(buttonData(card, WRITE_REVIEW), card.message_id);
    await world.settled();
    // Карточка — прошлое сообщение: после `/tasks` живой экран другой. Ответ
    // продукта на кнопку прошлого сообщения (`OPEN_SCHOOL_BOT_STALE_ANSWER` бота), новых
    // сообщений нет, отзыв не записан. Живую карточку держит Е-8.
    expect(world.lastAnswer()).toBe(STALE_ANSWER);
    expect(mentor().lines()).toHaveLength(lines);
    expect(
      await reviewsIn(world, await campaignIdOf(world, mentorReview)),
    ).toEqual([]);
  });

  test('Е-8. живые карточки отзывов, окно закрылось и утренняя сводка прошла: «✍️ Написать отзыв» Андрея и ментора — «⌛ …уже закрыта» с [[Назад]], отзывов нет', async () => {
    const mentorLine = await arrived(mentor(), MENTOR_REVIEW_CASE);
    const andreyLine = await arrived(andrey(), ANDREY_REVIEWS_CASE);
    await toCase(andrey(), andreyLine);
    expect(andrey().last().text).toContain(writtenOf(0));
    await toCase(mentor(), mentorLine);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);

    clockOf(world).advance(7 * DAY + 60 * 60 * 1000);
    expectOk(await world.app.runJob(TaskModuleDef, RemindTasksJobDef));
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
    expect(world.lastAnswer()).not.toBe(STALE_ANSWER);
    expect(andrey().last().text).toContain(WINDOW_CLOSED);
    expect(rowsOf(andrey().last())).toEqual([[BACK]]);

    await mentor().press(WRITE_REVIEW);
    expect(world.lastAnswer()).not.toBe(STALE_ANSWER);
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
  world: BotWorld,
  campaignId: string,
): Promise<string> {
  const skip = [MENTOR_USER, MARINA_USER];
  const view = expectOk(
    await world.app.apiApp.dispatch(
      PeerReviewModuleDef,
      GetCampaignRecipientsUcDef.command({ campaignId }),
      await world.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    ),
  );
  const other = view.recipients.find((item) => !skip.includes(item.userId));
  if (other === undefined) throw new Error('нет третьего адресата');
  return other.userId;
}

describe('уход и возврат: дела окна «ушёл» (BotWorld)', () => {
  let world: BotWorld;
  const andrey = () => world.person(ANDREY_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('outcome-reviews-left-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-4. Андрей покидает учёбу → Андрею «напиши отзыв ментору», ментору «отзыв о подопечном» (карточка — «покинул учёбу»); ментор возвращает Андрея → обе задачи cancelled, карточек нет', async () => {
    await dropStudent(world.app, {
      studentTelegramId: ANDREY_TG,
      streamId: STREAM,
      studentId: RECORD,
    });
    await arrived(andrey(), ANDREY_LEFT_CASE);
    const line = await arrived(mentor(), MENTOR_REVIEW_CASE);

    await toCase(mentor(), line);
    expect(mentor().last().text).toContain(MENTOR_LEFT_HEAD);

    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        ReinstateStudentUcDef.command({ streamId: STREAM, studentId: RECORD }),
        await world.app.userByTelegramId(MENTOR_TG),
        testTrace(),
      ),
    );

    expect(await settledTaskKinds(world.app, ANDREY_TG, [])).toEqual([]);
    expect(await settledTaskKinds(world.app, MENTOR_TG, [])).toEqual([]);
    expect(await tasksOf(world, mentorReview)).toMatchObject([
      { status: 'closed', outcome: 'cancelled' },
    ]);
    expect(await tasksOf(world, subjectReviews)).toMatchObject([
      { status: 'closed', outcome: 'cancelled' },
    ]);
  });
});

describe('выпуск: сверки при старте заводят дела тихо (BotWorld)', () => {
  let world: BotWorld;
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('outcome-reviews-release-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-6. ждущий итога и живое окно без задач → перезапуск со сверками — задачи трёх видов открыты, «Нового дела» нет, «📋 Мои задачи (2)» у ментора', async () => {
    await finishProgram(world);
    // Запись Марины в мире уже с итогом: возвращаем её в учёбу, итог — заново.
    await makeStudentActive(world.app, MARINA_RECORD);
    await completeStudent(world.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM,
      studentId: MARINA_RECORD,
      outcome: 'advanced',
    });
    expect(
      await settledTaskKinds(world.app, MENTOR_TG, [mentorReview, outcomeDue]),
    ).toEqual([mentorReview, outcomeDue]);
    expect(
      await settledTaskKinds(world.app, MARINA_TG, [subjectReviews]),
    ).toEqual([subjectReviews]);
    await world.settled();
    const cases = (person: BotPerson) => linesWith(person, NEW_CASE).length;
    const before = [cases(mentor()), cases(world.person(MARINA_TG))];
    await new JsonFile(join(world.dbDir, DATA_FILES.task)).write([]);
    expect(await openTaskKinds(world.app, MENTOR_TG)).toEqual([]);

    world = await world.restart();
    expectOk(await world.app.runJob(StreamModuleDef, SyncStudentTasksJobDef));
    expectOk(
      await world.app.runJob(PeerReviewModuleDef, SyncReviewTasksJobDef),
    );
    await world.settled();

    expect(await openTaskKinds(world.app, MENTOR_TG)).toEqual([
      mentorReview,
      outcomeDue,
    ]);
    expect(await openTaskKinds(world.app, MARINA_TG)).toEqual([subjectReviews]);
    expect([cases(mentor()), cases(world.person(MARINA_TG))]).toEqual(before);
    await mentor().say('/start');
    expect(labelsOf(mentor().last())).toContain(`${TASKS} (2)`);
  });
});

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: BotWorld, tg: number): string =>
  join(
    world.conversations,
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

/** Снимок беседы: ссылки кнопок — как их пишет беседа. */
type Snapshot = {
  refs: { ref: string; kind: string; label: string }[];
};

describe('лежащие ссылки прежних уведомлений (BotWorld)', () => {
  let world: BotWorld;
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('outcome-reviews-old-links-e2e');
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
  ): Promise<string> => {
    const button = buttonData(line, TO_TASK);
    world = await world.restart();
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
    world = await world.restart();
    return button;
  };

  test('Е-7. ссылка прежнего «Студент прошёл программу» — прогресс студента; ссылка прежнего «Окно отзывов» — окно отзывов (имена экранов прежние)', async () => {
    await finishProgram(world);
    const line = await arrived(mentor(), OUTCOME_CASE);
    const button = await oldLink(
      line,
      'openSchoolUi/learning/studyProgress',
      { studentId: RECORD },
      '📊 Прогресс студента',
    );

    await mentor().tap(button, line.message_id);
    expect(mentor().last().text).toContain('Андрей');
    expect(mentor().last().text).toContain('JS Core — Поток 2');

    await completeStudent(world.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM,
      studentId: RECORD,
      outcome: 'advanced',
    });
    const review = await arrived(mentor(), MENTOR_REVIEW_CASE);
    const campaignId = await campaignIdOf(world, mentorReview);
    const link = await oldLink(
      review,
      'openSchoolUi/peer-review/reviewCampaign',
      { campaignId },
      'Окно отзывов',
    );

    await mentor().tap(link, review.message_id);
    expect(mentor().last().text).toContain(CAMPAIGN_ASK);
    expect(labelsOf(mentor().last())).toContain('Студент — Андрей');
  });
});
