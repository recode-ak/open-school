import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { CompleteStepUcDef } from '@o-scl/domain/stream/contract';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Прохождение шага на настоящей сборке, студент Андрей (поток 2, один
// выданный шаг):
// - П (программа): карточка потока → программа → текущий шаг — только
//   материал, без занятия;
// - П (занятие): меню → хаб → «Начать занятие» → «✅ Выполнено» —
//   `completeStep` домена → следующий шаг и итог урока новыми сообщениями →
//   «Следующий урок»;
// - П (polis молчит): «✅ Выполнено» оставляет урок и кнопки; ожил — первое
//   нажатие показывает свежий экран, второе отмечает; лишних отметок нет.
// Граница: тексты — снимки; права трёх аудиторий, кнопки шага по состоянию,
// переходы по уровням — код экранов `frontend/learning`; след в истории
// (D-UI-52) — тесты видов шага и итога.

// Андрей: студент потока 2 с одним выданным шагом
const STREAM_ROW = '🔵 JS Core — Поток 2';
const PROGRAM_BUTTON = '📖 Программа модуля';
const COMPLETE = '✅ Выполнено';
const TO_CURRENT = '▶️ К текущему шагу';
const TO_LESSON = '📖 К уроку';
const STUDY = '🎓 Моя учёба';
const START = '▶️ Начать занятие';
const NEXT_LESSON = '▶️ Следующий урок';
const FIRST_STEP_BODY = 'рекомендуется объявлять переменные через const';
const SECOND_STEP_BODY = 'Язык JavaScript имеет динамическую типизацию';
/** Слова слоя после нажатия, на которое polis не ответил (D-UI-266). */
const UNSURE =
  'Сервис недоступен. Записалось ли, неизвестно. Проверь, прежде чем повторить.';
const STALE =
  'Данные могли устареть. Нажми кнопку действия — покажу, как сейчас.';
const NOT_REFRESHED = 'Обновить экран не удалось. Попробуй позже.';
const REFRESHED = 'Экран обновился. Проверь, прежде чем повторить.';

const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('E2E: прохождение шага', () => {
  let world: SchoolWorld;
  let polis: { down: boolean };

  beforeEach(async () => {
    polis = { down: false };
    world = await OpenSchoolWorld.create('learning-step-e2e', { polis });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Человек открывает программу потока 2 с карточки потока. */
  async function openProgram(key: string): Promise<SchoolPerson> {
    const person = world.person(key);
    await person.say('/start');
    await person.press('🏫 Школа');
    await person.press('📚 Потоки');
    await person.press(STREAM_ROW);
    await person.press(PROGRAM_BUTTON);
    return person;
  }

  /** Человек начинает занятие из хаба: меню → «🎓 Моя учёба» → «Начать занятие». */
  async function startSession(key: string): Promise<SchoolPerson> {
    const person = world.person(key);
    await person.say('/start');
    await person.press(STUDY);
    await person.press(START);
    return person;
  }

  test('студент: шаг программы — только материал: «К текущему шагу» с навигацией, без «Начать занятие» и «Выполнено»', async () => {
    const student = await openProgram('andrey');

    expect(labelsOfLast(student)).toContain(TO_CURRENT);
    await student.press(TO_CURRENT);

    expect(student.last().text).toContain(FIRST_STEP_BODY);
    expect(labelsOfLast(student)).toContain(TO_LESSON);
    expect(labelsOfLast(student)).not.toContain(START);
    expect(labelsOfLast(student)).not.toContain(COMPLETE);
  });

  test('студент: «Выполнено» — следующий шаг и итог урока новыми сообщениями; прошлые остаются в беседе без кнопок, с отметкой нажатого (D-UI-52)', async () => {
    const student = await startSession('andrey');
    const first = student.last();

    await student.press(COMPLETE);

    const second = student.last();
    expect(second.message_id).not.toBe(first.message_id);
    expect(second.text).toContain(SECOND_STEP_BODY);
    const kept = student.lines().find((l) => l.message_id === first.message_id);
    expect(kept?.text).toContain(FIRST_STEP_BODY);
    expect(kept?.text).toContain(COMPLETE);
    expect(kept?.keyboard.flat()).toEqual([]);

    await student.press(COMPLETE);
    const done = student.last();
    expect(done.message_id).not.toBe(second.message_id);
    expect(done.text).toContain('Урок «Переменные и типы» пройден');

    await student.press(NEXT_LESSON);
    expect(student.last().message_id).not.toBe(done.message_id);
    expect(
      student.lines().find((l) => l.message_id === done.message_id)?.text,
    ).toContain('Урок «Переменные и типы» пройден');
  });

  /** Сколько раз бот позвал отметку шага — и принятых, и отказанных. */
  function countMarks(): () => number {
    const { calls } = spyOn(world.core.app.apiApp, 'dispatchByName').mock;
    return () =>
      calls.filter(([, { uc }]) => uc === CompleteStepUcDef.name).length;
  }

  test('polis молчит: «Выполнено» оставляет урок и кнопки; ожил — первое нажатие показывает свежий экран, второе отмечает шаг', async () => {
    const student = await startSession('andrey');
    const marks = countMarks();
    const lesson = student.last();
    const buttons = labelsOfLast(student);
    polis.down = true;

    await student.press(COMPLETE);
    const silent = student.last();
    expect(silent.message_id).toBe(lesson.message_id);
    expect(silent.text).toBe(`${UNSURE}\n\n${STALE}\n\n${lesson.text}`);
    expect(labelsOfLast(student)).toEqual(buttons);
    expect(marks()).toBe(1);

    await student.press(COMPLETE);
    expect(student.answer()).toBe(NOT_REFRESHED);
    expect(student.last().text).toBe(silent.text);
    expect(marks()).toBe(1);

    polis.down = false;
    await student.press(COMPLETE);
    expect(student.last().text).toBe(`${REFRESHED}\n\n${lesson.text}`);
    expect(labelsOfLast(student)).toEqual(buttons);
    expect(marks()).toBe(1);

    await student.press(COMPLETE);
    expect(student.last().text).toContain(SECOND_STEP_BODY);
    expect(marks()).toBe(2);
  });

  test('polis молчит: два быстрых нажатия «Выполнено» — отметка вызвана один раз', async () => {
    const student = await startSession('andrey');
    const marks = countMarks();
    const lesson = student.last();
    const data = OpenSchoolWorld.buttonData(lesson, COMPLETE);
    const tap = () =>
      OpenSchoolWorld.tap(world, student, data, lesson.message_id);
    polis.down = true;

    expect(await Promise.all([tap(), tap()])).toEqual([
      undefined,
      NOT_REFRESHED,
    ]);

    expect(marks()).toBe(1);
    expect(student.last().text).toContain(FIRST_STEP_BODY);
  });
});
