import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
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
//   «Следующий урок».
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

const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('E2E: прохождение шага', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('learning-step-e2e');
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
});
