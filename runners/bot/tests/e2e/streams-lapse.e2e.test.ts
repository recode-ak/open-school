import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import {
  EditStreamUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  InactivitySweepJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { GROUP_LEAVE_LINE } from '@o-scl/ui';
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
  CORE_EDUCATION_ANCHOR,
  CORE_EDUCATION_WORLD,
  type WorldDefinition,
} from '../worlds';

// Срок без занятий потока и запись «перестал учиться» на `dmg-ui`. Путь
// человека сквозь сборку: правка потока → обход (Job) → события цепочки →
// предупреждения студенту и ментору → переходы из них; запись платформы →
// уход, сообщения обоим, задачи простоя закрыты, окно отзывов «ушёл» и его
// задачи; экран итога без «Снять» и лежащая кнопка прежнего «⛔ Снять с учёбы»;
// пауза после предупреждения — что обещано ментору и что приходит; выпускник
// прошлого потока уходит из следующего — строка о группе и одно исключение.
// Граница: тексты сообщений и экранов — снимки примеров и тесты кода; здесь
// — строки, по которым видно, что путь дошёл, и фактические ряды кнопок.
// Правило цепочки по дням (срок, +2, +4, сброс, «Напомнить позже» не сдвигает) —
// агрегат студента и Job (домен); разбор срока — `StreamIdleTermVo` и код
// экрана (одна неверная строка здесь); адресаты по инициатору —
// `AbandonmentRecipientsDqs`; права правки потока — Policy потока.
// Время — управляемые часы мира: Андрей учится в идущем потоке, шаг выдан
// за 15 дней до якоря — день N без занятий = якорь − 15 дней + N дней.
// Обход — `InactivitySweepJob` через `world.core.app.runJob` (расписания в мире
// нет). «Ровно одно» и «ничего не придёт» — после покоя мира `world.settled()`.

const ANDREY_TG = 1003; // «Андрей» — студент потока 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»

const DAY = 24 * 60 * 60 * 1000;

/** День `n` без занятий Андрея: шаг выдан за 15 дней до якоря. */
const dayOf = (n: number): number =>
  CORE_EDUCATION_ANCHOR.getTime() - 15 * DAY + n * DAY;

const MENTORING = '🛠️ Менторинг';
const ACTIVE_ROW = '🔵 JS Core — Поток 2';
const EDIT = '✏️ Изменить';
const EDIT_HEAD = '✏️ Изменить поток «JS Core — Поток 2»';
const IDLE_TERM = '✏️ Срок без занятий';
const TERM_HEAD = '✏️ Срок без занятий в потоке «JS Core — Поток 2»';
const BAD_TERM =
  'Такой срок не подходит — напиши число и букву: d — дни, w — недели. Например, 10d — 10 дней, 2w — 2 недели. Можно от 10d до 90d.';
const TERM_CHANGED = '✅ Срок без занятий: 10 дн.';
const TERM_SAME = 'Срок не изменился: 10 дн.';
const BACK = 'Назад';
const YES = 'Да';

const WARNING = 'Ты не занимаешься в потоке «JS Core — Поток 2» 10 дн.';
const WARNING_ANY = 'Ты не занимаешься в потоке';
const REPORTED =
  'Андрей не занимается в потоке «JS Core — Поток 2» 12 дн.; студенту было уведомление.';
const REPORTED_ANY = 'студенту было уведомление';
const LAPSED = 'Ты перестал учиться в потоке «JS Core — Поток 2».';
const RECORDED =
  'Записали «перестал учиться»: Андрей, поток «JS Core — Поток 2».';
const RECORDED_ANY = 'Записали «перестал учиться»';
/** «Новая задача» окна отзывов «ушёл»: ментору — отзыв о подопечном, Андрею — отзыв ментору. */
const MENTOR_REVIEW_CASE =
  '📋 Новая задача: отзыв о подопечном — Андрей, окно закроется через 3 дн.';
const ANDREY_REVIEW_CASE =
  '📋 Новая задача: учёба в потоке «JS Core — Поток 2» закончилась — напиши отзыв ментору, окно закроется через 3 дн.';
const TO_TASK = '▶️ К задаче';
/** Шапка прежнего приглашения окна отзывов: его больше нет. */
const OLD_LEFT_INVITE = 'Отзывы по потоку';
const MENTOR_REVIEW_HEAD =
  '✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: студент перестал учиться';
const ANDREY_REVIEW_HEAD = '✍️ Ты перестал учиться в потоке «JS Core — Поток 2»';
const TO_STUDY = '▶️ К учёбе';
const PAUSE = '⏸ Пауза';
const DROP = '🚪 Покинуть учёбу';
const DROP_CONFIRM = 'Покинуть учёбу?';
/** Прощание карточки потока (`streamLeft`): поток по названию, как у задачи «Учёба стоит». */
const DROPPED = '🚪 Ты покинул учёбу в потоке «JS Core — Поток 2».';
const LEFT = 'покинул учёбу';
const PROFILE = '👤 Профиль';
const STUDENT_CARD = '🎓 Карточка студента';
const NEVER_STARTED = 'Статус: 🚪 Не начинал';
const START_SESSION = '▶️ Начать занятие';
const LAPSE_LINE = '📅 Предупреждение студенту было';
const WEEK = 'Неделя';
/** Сообщение ментору о паузе (`pauseReported`): первая строка. */
const ON_PAUSE = 'на паузе в потоке «JS Core — Поток 2» по';
const CASE_DUE = 'придёт задача';
/** Пауза с дня 10 (18 сент.) на неделю: по 24 сент.; ментор узнает 27 сент. — сообщением о записи. */
const PAUSED_WARNED = 'на паузе в потоке «JS Core — Поток 2» по 24 сент.';
const CASE_DUE_WARNED =
  'Если после паузы учёба так и будет стоять, 27 сент. придёт сообщение, а 29 сент. запишем «перестал учиться».';
/** Пауза с дня 12 (20 сент.), запись была на 22 сент.: по 26 сент.; сообщение 29 сент., запись 1 окт. */
const RECORD_MOVED =
  'Запись «перестал учиться» была на 22 сент.; студент на паузе по 26 сент.';
const RECORD_NEXT =
  'Если и после паузы учёба будет стоять — 29 сент. придёт сообщение, а 1 окт. запишем.';

const STUDENTS = '👥 Студенты';
const NEXT = 'След. ▶️';
const OUTCOME = '🎯 Итог';
const UNFINISHED = '❌ Не пройден';
const TO_STUDENT = '⬅️ К студенту';
const OUTCOME_STOPPED = 'Студент перестал учиться: итог не нужен.';
const ABANDON = '⛔ Снять с учёбы';
/** Ответ школы на устаревшую кнопку (`OPEN_SCHOOL_BOT_STALE_ANSWER`). */
const STALE = 'Кнопка устарела.';

/**
 * Тот же мир, но Андрей — выпускник прошлого потока: тот завершён, темы у него
 * не было, «что дальше» Андрей не выбрал. В поток 2 он пришёл после выпуска.
 */
const GRADUATE_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-lapse-graduate',
  description: 'Студент идущего потока — выпускник прошлого потока без темы',
  streams: [
    ...(CORE_EDUCATION_WORLD.streams ?? []),
    {
      key: 'stream-past',
      title: 'Давний поток',
      description: 'Завершённый поток без темы в группе студентов.',
      courseKey: 'course-js-basics',
      moduleKey: 'mod-js-syntax',
      mentorKey: 'mentor2',
      status: 'completed',
      startedAt: 'T-60d',
    },
  ],
  students: [
    ...(CORE_EDUCATION_WORLD.students ?? []),
    {
      key: 'student-andrey-past',
      personKey: 'andrey',
      streamKey: 'stream-past',
      enrolledAt: 'T-60d',
      status: 'advanced',
      completedAt: 'T-20d',
      steps: [],
    },
  ],
};

/** Сколько раз Андрея исключили из группы студентов: баны и разбаны. */
const exclusionsOf = (world: SchoolWorld) => {
  const count = (method: 'banChatMember' | 'unbanChatMember') =>
    world.telegram.journal.filter(
      (call) =>
        call.method === method &&
        String(call.params.chat_id) === String(TEST_SCHOOL.studentGroup.id) &&
        call.params.user_id === ANDREY_TG,
    ).length;
  return { ban: count('banChatMember'), unban: count('unbanChatMember') };
};

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Ряды клавиатуры сообщения: подписи кнопок по рядам. */
const rowsOf = (line: BotChatLine): string[][] =>
  line.keyboard.map((row) => row.map((button) => button.text));

/** Сообщения человека, текст которых содержит `words`. */
const linesWith = (person: SchoolPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

/** Часы мира вперёд на `ms`; задания запускает тест. */
const advance = (world: SchoolWorld, ms: number): void =>
  world.core.setNow(world.core.now() + ms);

const sweep = async (world: SchoolWorld) =>
  expectOk(await world.core.app.runJob(StreamModuleDef, InactivitySweepJobDef));

/** Человек мира по Telegram: от его имени команды и чтения мимо беседы. */
const userOf = (world: SchoolWorld, tg: number) =>
  world.core.app.userByTelegramId(tg);

/** Срок без занятий потока 2 — правка ментором мимо беседы. */
const setTerm = async (world: SchoolWorld, idleTerm: string) =>
  expectOk(
    await world.core.app.apiApp.dispatch(
      StreamModuleDef,
      EditStreamUcDef.command({ streamId: STREAM, idleTerm }),
      await userOf(world, MENTOR_TG),
      testTrace(),
    ),
  );

/** Действующий срок потока 2 глазами ментора. */
const termOf = async (world: SchoolWorld): Promise<number> =>
  expectOk(
    await world.core.app.apiApp.dispatch(
      StreamModuleDef,
      GetStreamUcDef.command({ streamId: STREAM }),
      await userOf(world, MENTOR_TG),
      testTrace(),
    ),
  ).idleTermDays;

/** Запись Андрея в потоке глазами самого Андрея. */
const recordOf = async (world: SchoolWorld) =>
  expectOk(
    await world.core.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId: STREAM }),
      await userOf(world, ANDREY_TG),
      testTrace(),
    ),
  ).student;

/** Мир осел, сообщение с `words` есть; первое такое. */
const arrived = async (
  world: SchoolWorld,
  person: SchoolPerson,
  words: string,
): Promise<BotChatLine> => {
  await world.settled();
  const [line] = linesWith(person, words);
  if (line === undefined) throw new Error(`нет «${words}»`);
  return line;
};

/** Сообщение `messageId` чата человека в нынешней правке. */
const lineOf = (person: SchoolPerson, messageId: number): BotChatLine => {
  const line = person.lines().find((l) => l.message_id === messageId);
  if (line === undefined) throw new Error(`нет сообщения ${messageId}`);
  return line;
};

/** Нажатие кнопки `label` на сообщении `line` (не обязательно последнем). */
const tapOn = (person: SchoolPerson, line: BotChatLine, label: string) =>
  person.pressIn(line.text, label);

describe('срок без занятий: правка потока (OpenSchoolWorld)', () => {
  let world: SchoolWorld;

  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-lapse-term-e2e', {
      at: dayOf(3),
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Л-1. «✏️ Изменить поток» → «✏️ Срок без занятий» (30 дн., ряды) → «9d» — отказ → «10d» — «✅ Срок без занятий: 10 дн.» над правкой потока; снова «10d» — «не изменился»; «Назад» — правка потока без правки', async () => {
    await mentor().say('/start');
    await mentor().press(MENTORING);
    await mentor().press(ACTIVE_ROW);
    await mentor().press(EDIT);
    expect(mentor().last().text).toContain(EDIT_HEAD);
    expect(labelsOf(mentor().last())).toContain(IDLE_TERM);

    await mentor().press(IDLE_TERM);
    expect(mentor().last().text).toContain(`${TERM_HEAD}: 30 дн.`);
    // Фактически: ввод срока — сообщением, кнопки ввода нет; своей кнопки
    // «Назад» у экрана нет — «Назад» беседы.
    expect(rowsOf(mentor().last())).toEqual([[BACK]]);

    await mentor().say('9d');
    // Отказ первого текста (D-UI-229): отдельным сообщением; экран срока выше,
    // «Назад» жив, ввод ждёт снова — без шага поля и отмены.
    expect(mentor().last().text).toContain(BAD_TERM);
    expect(mentor().last().text).not.toContain(TERM_HEAD);
    expect(mentor().place().text).toContain(`${TERM_HEAD}: 30 дн.`);
    expect(rowsOf(mentor().place())).toEqual([[BACK]]);
    expect(await termOf(world)).toBe(30);

    await mentor().say('10d');
    expect(mentor().last().text).toContain(TERM_CHANGED);
    expect(mentor().last().text).toContain(EDIT_HEAD);
    expect(
      mentor().last().text.indexOf(TERM_CHANGED) <
        mentor().last().text.indexOf(EDIT_HEAD),
    ).toBe(true);
    expect(await termOf(world)).toBe(10);

    await mentor().press(IDLE_TERM);
    expect(mentor().last().text).toContain(`${TERM_HEAD}: 10 дн.`);
    await mentor().say('10d');
    expect(mentor().last().text).toContain(TERM_SAME);
    expect(mentor().last().text).toContain(EDIT_HEAD);

    await mentor().press(IDLE_TERM);
    await mentor().press(BACK);
    expect(mentor().last().text).toContain(EDIT_HEAD);
    expect(mentor().last().text).not.toContain(TERM_CHANGED);
    expect(await termOf(world)).toBe(10);
  });
});

describe('срок без занятий: цепочка до записи «перестал учиться» (OpenSchoolWorld)', () => {
  let world: SchoolWorld;

  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-lapse-e2e', {
      at: dayOf(10),
    });
    await setTerm(world, '10d');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** День 10: обход → предупреждение Андрею. */
  const warned = async (): Promise<BotChatLine> => {
    await sweep(world);
    return arrived(world, andrey(), WARNING_ANY);
  };

  test('Л-2. срок 10: день 10 — Андрею одно предупреждение (ряды) → «▶️ К учёбе» — шаг; карточка ментора — «📅 Предупреждение было»; день 12 — ментору одно; день 14 — запись: обоим сообщения, задачи простоя закрыты, у обоих задача отзыва, окно «ушёл», карточка студента с выбывшими', async () => {
    const warning = await warned();

    expect(linesWith(andrey(), WARNING_ANY)).toHaveLength(1);
    expect(warning.text).toContain(WARNING);
    // Фактически: ссылки уведомления — по ряду на ссылку (spec — одним рядом).
    expect(rowsOf(warning)).toEqual([[TO_STUDY], [PAUSE], [DROP]]);
    expect(linesWith(mentor(), REPORTED_ANY)).toEqual([]);

    await tapOn(andrey(), warning, TO_STUDY);
    expect(labelsOf(andrey().last())).toContain(START_SESSION);

    await mentor().say('/tasks');
    expect(mentor().last().text).toContain(LAPSE_LINE);

    advance(world, 2 * DAY);
    await sweep(world);
    const reported = await arrived(world, mentor(), REPORTED_ANY);
    expect(linesWith(mentor(), REPORTED_ANY)).toHaveLength(1);
    expect(reported.text).toContain(REPORTED);
    expect(rowsOf(reported)).toEqual([[PROFILE]]);
    expect(linesWith(andrey(), WARNING_ANY)).toHaveLength(1);

    advance(world, 2 * DAY);
    await sweep(world);
    await world.settled();

    expect(linesWith(andrey(), LAPSED)).toHaveLength(1);
    // Другой учёбы и ролей у Андрея нет — строка о выводе из группы (SC-2, К-13).
    expect(linesWith(andrey(), LAPSED)[0]?.text).toContain(GROUP_LEAVE_LINE);
    const recorded = linesWith(mentor(), RECORDED_ANY);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.text).toContain(RECORDED);
    expect(recorded[0]?.text).toContain(
      'Занятий не было 14 дн., предупреждения были.',
    );
    // Окно отзывов «ушёл» — реакция на `abandoned`: обоим «Новая задача» об
    // отзыве, приходит независимо; приглашений нет.
    const mentorCase = linesWith(mentor(), MENTOR_REVIEW_CASE);
    expect(mentorCase).toHaveLength(1);
    expect(linesWith(andrey(), ANDREY_REVIEW_CASE)).toHaveLength(1);
    expect(linesWith(mentor(), OLD_LEFT_INVITE)).toEqual([]);
    expect(await recordOf(world)).toMatchObject({
      status: 'abandoned',
      abandonDetails: { who: 'platform', cause: 'inactivity' },
    });

    // Задачи простоя закрыты; окно «ушёл» открыло обоим по задаче отзыва (Т3 Ф6)
    // — виды задач в домене, тексты карточек — у вкладов отзывов.
    const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;
    // Андрей был последним учащимся потока, но «поток можно завершить» ждёт
    // этих отзывов.
    expect(await openTaskKinds(world.core.app, ANDREY_TG)).toEqual([
      subjectReviews,
    ]);
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toEqual([
      mentorReview,
    ]);

    // Карточки задач отзывов говорят «перестал учиться», а не «покинул».
    await tapOn(mentor(), mentorCase[0] as BotChatLine, TO_TASK);
    expect(mentor().last().text).toContain(MENTOR_REVIEW_HEAD);
    const andreyCase = linesWith(
      andrey(),
      ANDREY_REVIEW_CASE,
    )[0] as BotChatLine;
    await tapOn(andrey(), andreyCase, TO_TASK);
    expect(andrey().last().text).toContain(ANDREY_REVIEW_HEAD);

    // Карточка студента с выбывшими — выбывший Андрей на ней. Фактически:
    // Андрей не прошёл ни шага — «🚪 Не начинал» сильнее причины ухода
    // (`study-status-lines.ts`, С-1); «перестал учиться» у начавшего — С-1,
    // у записанного платформой на экране итога — Л-5.
    await tapOn(mentor(), recorded[0] as BotChatLine, STUDENT_CARD);
    expect(mentor().last().text).toContain('🚫 Андрей');
    expect(mentor().last().text).toContain(NEVER_STARTED);
  });

  test('Л-3. предупреждение, через день Андрей начинает занятие — день 12 ментору ничего, день 14 записи нет, запись учится', async () => {
    const warning = await warned();

    advance(world, DAY);
    await tapOn(andrey(), warning, TO_STUDY);
    await andrey().press(START_SESSION);

    advance(world, DAY);
    await sweep(world);
    advance(world, 2 * DAY);
    await sweep(world);
    await world.settled();

    expect(linesWith(mentor(), REPORTED_ANY)).toEqual([]);
    expect(linesWith(mentor(), RECORDED_ANY)).toEqual([]);
    expect(linesWith(andrey(), LAPSED)).toEqual([]);
    expect(await recordOf(world)).toMatchObject({ status: 'active' });
  });

  test('Л-4. «🚪 Покинуть учёбу» из предупреждения → карточка потока → «Покинуть учёбу?» → «Да» → прощание; ментору — «покинул учёбу», «Записали» нет', async () => {
    const warning = await warned();

    await tapOn(andrey(), warning, DROP);
    expect(labelsOf(andrey().last())).toContain(DROP);
    await andrey().press(DROP);
    expect(andrey().last().text).toContain(DROP_CONFIRM);
    await andrey().press(YES);
    await world.settled();
    expect(linesWith(mentor(), LEFT)).not.toEqual([]);

    expect(linesWith(andrey(), DROPPED)).toHaveLength(1);
    // Основание читается уже после ухода: другого нет — строка о группе (SC-1).
    expect(linesWith(andrey(), DROPPED)[0]?.text).toContain(GROUP_LEAVE_LINE);
    expect(linesWith(mentor(), RECORDED_ANY)).toEqual([]);
    expect(linesWith(andrey(), LAPSED)).toEqual([]);
    expect(await recordOf(world)).toMatchObject({
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
    });
  });

  test('Л-5. экран итога открыт до записи: рядов «Снять» нет; итог после записи — экран перечитан: «Студент перестал учиться: итог не нужен.», итоги скрыты', async () => {
    await warned();
    advance(world, 2 * DAY);
    await sweep(world);
    await arrived(world, mentor(), REPORTED_ANY);

    await mentor().say('/start');
    await mentor().press(MENTORING);
    await mentor().press(ACTIVE_ROW);
    // Листание и экран итога — правки одного сообщения: читаем его по
    // `message_id`, а не последнее в чате — сообщение реакции, пришедшее по
    // ходу, не сбивает листание.
    const { message_id: screenId } = mentor().place();
    await mentor().press(STUDENTS);
    const shown = () => lineOf(mentor(), screenId);
    for (let step = 0; step < 5 && !shown().text.includes('Андрей'); step++) {
      await tapOn(mentor(), shown(), NEXT);
    }
    await tapOn(mentor(), shown(), OUTCOME);
    expect(labelsOf(shown())).toContain(UNFINISHED);
    expect(labelsOf(shown())).not.toContain(ABANDON);

    advance(world, 2 * DAY);
    await sweep(world);
    await arrived(world, mentor(), RECORDED_ANY);

    // Сообщения о записи уже ниже экрана итога — жмём на нём, не в живом месте.
    await tapOn(mentor(), shown(), UNFINISHED);
    // Подтверждение приходит новым сообщением внизу — это живое место.
    await mentor().press(YES);

    const screen = mentor()
      .lines()
      .findLast((line) => line.text.includes(OUTCOME_STOPPED));
    expect(screen).toBeDefined();
    expect(rowsOf(screen as BotChatLine)).toEqual([[TO_STUDENT], [BACK]]);
    expect(await recordOf(world)).toMatchObject({ status: 'abandoned' });
  });

  // П4 приёмки: взятие паузы снимает цепочку, но время без занятий уже дошло
  // до срока — в день, когда ментор узнает о простое после паузы, ему придёт
  // сообщение о записи, а не задача. Слова и даты — spec SC-6, SC-4 шаг 3.
  test('Л-7. предупреждён (день 10) → «⏸ Пауза» → «Неделя»: ментору «на паузе» — 27 сент. придёт сообщение, 29 сент. запишем, без «придёт задача»; обходы после паузы — сообщение о записи 27 сент. (день 19), не раньше', async () => {
    const warning = await warned();

    await tapOn(andrey(), warning, PAUSE);
    await andrey().press(WEEK);
    const paused = await arrived(world, mentor(), ON_PAUSE);

    expect(paused.text).toContain(PAUSED_WARNED);
    expect(paused.text).toContain(CASE_DUE_WARNED);
    expect(paused.text).not.toContain(CASE_DUE);

    advance(world, 7 * DAY);
    await sweep(world);
    advance(world, DAY);
    await sweep(world);
    await world.settled();
    expect(linesWith(mentor(), REPORTED_ANY)).toEqual([]);

    advance(world, DAY);
    await sweep(world);
    await arrived(world, mentor(), REPORTED_ANY);
    expect(linesWith(mentor(), REPORTED_ANY)).toHaveLength(1);
  });

  test('Л-8. ментору сообщили о записи (день 12) → «⏸ Пауза» → «Неделя»: ментору — запись была на 22 сент., на паузе по 26 сент.; 29 сент. придёт сообщение, 1 окт. запишем, без «придёт задача»', async () => {
    const warning = await warned();
    advance(world, 2 * DAY);
    await sweep(world);
    await arrived(world, mentor(), REPORTED_ANY);

    await tapOn(andrey(), warning, PAUSE);
    await andrey().press(WEEK);
    const paused = await arrived(world, mentor(), ON_PAUSE);

    expect(paused.text).toContain(RECORD_MOVED);
    expect(paused.text).toContain(RECORD_NEXT);
    expect(paused.text).not.toContain(CASE_DUE);
  });
});

describe('выпускник прошлого потока уходит из следующего (OpenSchoolWorld)', () => {
  let world: SchoolWorld;

  const andrey = () => world.person('andrey');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-lapse-graduate-e2e', {
      world: GRADUATE_WORLD,
      at: dayOf(10),
    });
    await setTerm(world, '10d');
    await sweep(world);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Л-9. запись «перестал учиться»: прошлый выпуск в группе не держит — в сообщении строка о группе, исключение одно', async () => {
    advance(world, 2 * DAY);
    await sweep(world);
    advance(world, 2 * DAY);
    await sweep(world);

    const lapsed = await arrived(world, andrey(), LAPSED);
    expect(exclusionsOf(world)).toEqual({ ban: 1, unban: 1 });
    expect(lapsed.text).toContain(GROUP_LEAVE_LINE);
  });

  test('Л-10. покинул учёбу сам: в прощании строка о группе, исключение одно', async () => {
    const warning = await arrived(world, andrey(), WARNING_ANY);
    await tapOn(andrey(), warning, DROP);
    await andrey().press(DROP);
    await andrey().press(YES);

    const farewell = await arrived(world, andrey(), DROPPED);
    expect(exclusionsOf(world)).toEqual({ ban: 1, unban: 1 });
    expect(farewell.text).toContain(GROUP_LEAVE_LINE);
  });
});

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: SchoolWorld, tg: number): string =>
  join(
    join(world.core.app.fixtures.dbDir, OPEN_SCHOOL_BOT_CONVERSATIONS),
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

/** Ссылка кнопки в снимке беседы — как её пишет беседа. */
type SnapshotRef = {
  ref: string;
  kind: string;
  action?: string;
  label: string;
} & Record<string, unknown>;

/** Снимок беседы: нужны только ссылки кнопок. */
type Snapshot = { refs: SnapshotRef[] };

describe('лежащая кнопка «⛔ Снять с учёбы» прежнего экрана итога (OpenSchoolWorld)', () => {
  let world: SchoolWorld;

  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-lapse-old-e2e', {
      at: dayOf(3),
    });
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
    await world.restart();
    const file = conversationFile(world, MENTOR_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    change(snapshot);
    await Bun.write(file, JSON.stringify(snapshot));
    await world.restart();
  };

  test('Л-6. экран итога с кнопкой «⛔ Снять с учёбы» и её подтверждением в снимке — «Кнопка устарела.», на «Да» — экран итога с этой заметкой; новых сообщений и ошибок в логе нет, запись учится, беседа жива', async () => {
    await mentor().say('/start');
    await mentor().press(MENTORING);
    await mentor().press(ACTIVE_ROW);
    await mentor().press(STUDENTS);
    for (
      let step = 0;
      step < 5 && !mentor().last().text.includes('Андрей');
      step++
    ) {
      await mentor().press(NEXT);
    }
    await mentor().press(OUTCOME);
    const screen = mentor().last();
    const unfinished = OpenSchoolWorld.buttonData(screen, UNFINISHED);
    // Ссылки беседы — буквы и цифры: новые — от ссылки итога.
    const abandon = `${unfinished}a`;
    const yes = `${unfinished}b`;
    // Прежняя версия: на экране кнопка действия `abandon` и подтверждение
    // её «Да» — ссылки снимка с тем же экраном и ревизией, что у итогов.
    await rewriteSnapshot((snapshot) => {
      const base = snapshot.refs.find((ref) => ref.ref === unfinished);
      if (base === undefined) throw new Error('в снимке нет кнопки итога');
      snapshot.refs.push(
        { ...base, ref: abandon, action: 'abandon', label: ABANDON },
        {
          ref: yes,
          kind: 'confirm',
          screen: base.screen,
          revision: base.revision,
          action: 'abandon',
          yes: true,
          label: YES,
        },
      );
    });
    const before = mentor().lines().length;
    const answers = () =>
      world.telegram.journal.filter(
        (call) => call.method === 'answerCallbackQuery',
      ).length;
    const answered = answers();

    // Нажатие исчезнувшего действия (dmg-ui 0.46, D-UI-199): ответ
    // «Кнопка устарела.», экран не тронут; «Да» его подтверждения — тот же
    // экран итога с этой заметкой над ним. Новых сообщений и записей лога
    // нет, домен не вызван.
    const answer = await OpenSchoolWorld.tap(
      world,
      mentor(),
      abandon,
      screen.message_id,
    );
    expect(answers() - answered).toBe(1);
    expect(answer).toBe(STALE);
    expect(mentor().last().text).toBe(screen.text);

    await OpenSchoolWorld.tap(world, mentor(), yes, screen.message_id);
    expect(answers() - answered).toBe(2);
    const view = mentor().last();
    expect(view.message_id).toBe(screen.message_id);
    expect(view.text).toBe(`${STALE}\n\n${screen.text}`);
    expect(labelsOf(view)).toContain(UNFINISHED);
    expect(labelsOf(view)).not.toContain(ABANDON);
    expect(mentor().lines().slice(before)).toEqual([]);
    expect(
      world.core.logs
        .filter((record) => record.level === 'error')
        .map((record) => record.message),
    ).toEqual([]);
    expect(await recordOf(world)).toMatchObject({ status: 'active' });

    // Беседа жива: живая кнопка того же экрана работает.
    await mentor().press(TO_STUDENT);
    expect(mentor().last().text).toContain('Андрей');
  });
});
