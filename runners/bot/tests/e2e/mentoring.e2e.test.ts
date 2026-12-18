import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  GetStudentProgressUcDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { type BotPerson, BotWorld } from '../helpers/bot-world';
import { openTaskKinds } from '../helpers/open-task-kinds';
import { waitUntil } from '../helpers/wait-until';

// Менторинг на боевой сборке бота (мир `core-education`: Алексей — ментор
// потока 2, Андрей учится в нём, Марина прошла модуль):
// - П + Д (итог): «🛠️ Менторинг» → «Мои потоки» → поток → «👥 Студенты» →
//   «🎯 Итог» → «Не пройден» с подтверждением — запись в домене, карточка
//   следующего студента, студенту ровно одно сообщение об итоге;
// - П (вход возврата): «⬅️ К студенту» из «🎯 Итог» ведёт в ту карточку, откуда
//   пришли: «по потоку» (из «Студенты») или «по человеку» (из «Студенчество»
//   профиля);
// - П (ряды «🎯 Итог»): три итога и «К студенту» — учёбу ментор не заканчивает
//   (D-OS-23). Запись «перестал учиться» на экране итога —
//   `streams-lapse.e2e.test.ts` (Л-5).
// «Ничего лишнего не придёт» — по покою мира `world.settled()`. Граница: тексты —
// снимки; права ролей (админ, организатор, чужой ментор), три
// итога, смена итога, публичная история шагов — Policy потока и студента и
// код экранов `frontend/mentoring`; сообщение «итог изменён» —
// `study-outcome.e2e.test.ts`.

const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2 (запись `f0f0…`)

const ACTIVE_ROW = '🔵 JS Core — Поток 2';
const ANDREY_RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';

const MENTORING = '🛠️ Менторинг';
const STUDENTS = '👥 Студенты';
const NEXT = 'След. ▶️';
const PROGRESS = '📊 Прогресс';
const OUTCOME = '🎯 Итог';
const ADVANCED = '✅ Пройден';
const NOT_ADVANCED = '🟡 Пройден, но не освоен';
const UNFINISHED = '❌ Не пройден';
const BACK = 'Назад';
const YES = 'Да';
const NO = 'Нет';
const TO_STUDENT = '⬅️ К студенту';
const PROFILE = '👤 Профиль';
const STUDY = '🎓 Студенчество';
/** Кнопка только карточки «по потоку». */
const COMPARE = '📋 Сравнить всех';
/** Кнопка только карточки «по человеку». */
const STREAM_OF_CARD = '🔎 Поток';
/** Сообщение студенту об итоге модуля. */
const STUDY_OUTCOME = '🎓 Итог по модулю';

const labelsOfLast = (person: BotPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** Ряды клавиатуры последнего сообщения: подписи кнопок по рядам. */
const rowsOfLast = (person: BotPerson) =>
  person.last().keyboard.map((row) => row.map((button) => button.text));

const withText = (lines: readonly BotChatLine[], text: string) =>
  lines.filter((line) => line.text.includes(text));

describe('E2E: менторинг — «Мои потоки», итог, история шагов', () => {
  let world: BotWorld;
  let mentor: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('mentoring-e2e');
    mentor = world.person(MENTOR_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Запись студента после сценария — глазами ментора потока. */
  const studentRecord = async (studentId: string) => {
    const owner = await world.app.userByTelegramId(MENTOR_TG);
    return expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentProgressUcDef.command({ studentId }),
        owner,
        testTrace(),
      ),
    ).student;
  };

  /** Экран «Мои потоки»: одно нажатие кнопки меню. */
  const toMyStreams = async (person: BotPerson) => {
    await person.say('/start');
    await person.press(MENTORING);
  };

  /** Карточка студента `name` потока 2: «Студенты», затем «След. ▶️», пока на карточке не он. */
  const openStudent = async (person: BotPerson, name: string) => {
    for (let step = 0; step < 5 && !person.last().text.includes(name); step++) {
      await person.press(NEXT);
    }
    expect(person.last().text).toContain(name);
  };

  /** Карточка студента `name` потока 2 — с экрана «Мои потоки»: поток, «Студенты», листание до имени. */
  const toStudentCard = async (person: BotPerson, name: string) => {
    await person.press(ACTIVE_ROW);
    await person.press(STUDENTS);
    await openStudent(person, name);
  };

  /** Сообщений «ничего нового» студент не получил: покой мира `world.settled()`. */
  const quiet = () => world.settled();

  test('итог «Не пройден»: подтверждение «Да» и «Нет» (слова — снимок), «Нет» ничего не меняет, «Да» — запись с итогом, карточка следующего студента, студенту ровно одно сообщение об итоге', async () => {
    const andrey = world.person(ANDREY_TG);
    await toMyStreams(mentor);
    await toStudentCard(mentor, 'Андрей');
    await mentor.press(OUTCOME);

    await mentor.press(UNFINISHED);

    expect(labelsOfLast(mentor)).toEqual(expect.arrayContaining([YES, NO]));
    await mentor.press(NO);
    expect((await studentRecord(ANDREY_RECORD)).status).toBe('active');
    expect(andrey.lines()).toEqual([]);

    await mentor.press(UNFINISHED);
    const before = mentor.lines().length;
    const confirm = await mentor.press(YES);
    await waitUntil(() => withText(andrey.lines(), STUDY_OUTCOME).length > 0);
    await quiet();

    expect((await studentRecord(ANDREY_RECORD)).status).toBe('unfinished');
    // Ответ на «Да» — карточка следующего студента на месте подтверждения;
    // Андрей учился последним — ментору одно «Новое дело» «поток можно
    // завершить» (п5 Ф2, К-9), и больше ничего нового.
    const card = mentor
      .lines()
      .find((line) => line.message_id === confirm.message_id);
    expect(card?.text).toContain('✅ Марина');
    expect(card?.text).not.toContain('Андрей');
    expect(card?.keyboard.flat().map((button) => button.text)).toEqual(
      expect.arrayContaining([PROGRESS, OUTCOME]),
    );
    // Текст «Нового дела» держит снимок карточек бота (D-OS-22): здесь — одно
    // новое сообщение о потоке Андрея и открытое дело «можно завершить».
    const added = mentor.lines().slice(before);
    expect(added).toHaveLength(1);
    expect(added[0]?.text).toContain(ACTIVE_ROW.slice('🔵 '.length));
    expect(await openTaskKinds(world.app, MENTOR_TG)).toContain(
      STREAM_TASK_KINDS.completable,
    );
    // «Новое дело» об отзывах приходит независимо (окно отзывов, Т3 Ф6) —
    // считаются сообщения об итоге, а не все строки.
    expect(withText(andrey.lines(), STUDY_OUTCOME)).toHaveLength(1);
  });

  test('Л-5. «🎯 Итог» учащегося — ряды: итоги, «К студенту», «Назад»; «⛔ Снять с учёбы» нет (D-OS-23)', async () => {
    await toMyStreams(mentor);
    await toStudentCard(mentor, 'Андрей');

    await mentor.press(OUTCOME);

    expect(rowsOfLast(mentor)).toEqual([
      [ADVANCED],
      [NOT_ADVANCED],
      [UNFINISHED],
      [TO_STUDENT],
      [BACK],
    ]);
  });

  test('«⬅️ К студенту» из итога — в карточку входа: «по потоку» из «Студенты», «по человеку» из «Студенчество» профиля', async () => {
    await toMyStreams(mentor);
    await toStudentCard(mentor, 'Андрей');
    await mentor.press(OUTCOME);
    await mentor.press(TO_STUDENT);

    expect(mentor.last().text).toContain('Андрей');
    expect(labelsOfLast(mentor)).toContain(COMPARE);

    await mentor.press(PROFILE);
    await mentor.press(STUDY);
    expect(labelsOfLast(mentor)).toContain(STREAM_OF_CARD);
    await mentor.press(OUTCOME);
    await mentor.press(TO_STUDENT);

    expect(labelsOfLast(mentor)).toContain(STREAM_OF_CARD);
    expect(labelsOfLast(mentor)).not.toContain(COMPARE);
  });
});
