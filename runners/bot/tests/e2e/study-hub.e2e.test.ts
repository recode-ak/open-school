import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Хаб «🎓 Моя учёба» на боевой сборке бота (мир `core-education`) — путь
// студента (П): меню → хаб живой записи → «Начать занятие» → занятие и
// карточка текущего шага в одно нажатие, на настоящих записях и программе.
// Граница: тексты — снимки, ветки хаба (выбор записи, список, исходы,
// «поток завершён», кнопки занятия, двери) — код экрана
// `frontend/learning/logic/src/my-study/study-hub.scode.test.ts`.

const ACTIVE_TITLE = 'JS Core — Поток 2';

const STUDY = '🎓 Моя учёба';
const START = '▶️ Начать занятие';
const CONTINUE = '▶️ Продолжить занятие';
const PROGRAM = '📖 Программа модуля';
const MY_STREAM = '📋 Поток';
const ALL = '🗂 Мои потоки';
const MAIN_MENU = '↩️ Главное меню';
const DONE_STEP = '✅ Выполнено';
const END_SESSION = '⏹ Завершить занятие';

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('E2E: хаб «Моя учёба» (беседа)', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('study-hub-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('живая запись (Андрей): в меню ровно одна «Моя учёба»; хаб сразу на живой записи, «🗂 Мои потоки» есть, «📋 Поток» нет, «Начать занятие» — занятие и карточка текущего шага в одно нажатие', async () => {
    const andrey = world.person('andrey');
    await andrey.say('/start');
    expect(
      labelsOfLast(andrey).filter((label) => label === STUDY),
    ).toHaveLength(1);

    await andrey.press(STUDY);

    expect(andrey.last().text).toContain(ACTIVE_TITLE);
    expect(labelsOfLast(andrey)).toEqual(
      expect.arrayContaining([START, PROGRAM, ALL, MAIN_MENU]),
    );
    // Учащемуся карточка потока — через «Мой прогресс», не с хаба.
    expect(labelsOfLast(andrey)).not.toContain(MY_STREAM);
    expect(labelsOfLast(andrey)).not.toContain(CONTINUE);

    await andrey.press(START);

    expect(andrey.last().text).toContain('знакомство с переменными');
    expect(labelsOfLast(andrey)).toContain(DONE_STEP);
    expect(labelsOfLast(andrey)).toContain(END_SESSION);
  });
});
