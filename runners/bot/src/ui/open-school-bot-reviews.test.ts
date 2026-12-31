import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../../tests/helpers/open-school-world';
import type { SchoolWorld } from '../../tests/helpers/open-school-world.types';
import { ReviewRounds } from '../../tests/helpers/review-rounds';
import {
  completeStudent,
  makeStudentActive,
} from '../../tests/helpers/student-fate';

// Двери отзывов на хабах беседы: мир `core-education` на боевой сборке,
// окно — настоящим путём (итог студента → событие → круг в polis). Студент
// с окном — Марина (1007): у неё и запись, и окно;
// ментор потока — 1004, модератор — 1005 (окна нет). Экраны и тексты хаба
// отзывов проверены в `frontend/peer-review`, права `canCreate` — в
// `frontend/mentoring`; здесь — что человек видит по цепочке меню → хаб.
// Остальных студентов (1003, 1008) отдельным миром не гоняем: их составы —
// в тестах кода экранов, подготовка окна у всех одна.

const MENTOR_TG = 1004;
const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';
const MARINA_USER_ID = '77777777-7777-4777-8777-777777777777';

const REVIEWS = '✍️ Написать отзывы';
const CREATE = '➕ Создать поток';
const HUB_TITLE = '💬 Мои отзывы';

describe('двери отзывов на хабах «Моя учёба» и «Мои потоки»', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('reviews-doors');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Итог Марины открывает окно отзывов: круг появляется в polis. */
  const openWindow = async (): Promise<void> => {
    await makeStudentActive(world.core.app, STUDENT_ID);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_ID,
      outcome: 'advanced',
    });
    await world.settled();
    const round = await new ReviewRounds(world.core.app).of({
      ...{ scopeId: STREAM_ID, subjectId: MARINA_USER_ID },
      fateKind: 'completed',
    });
    expect(round).toBeDefined();
  };

  test('студент с живым окном: «🎓 Моя учёба» → «✍️ Написать отзывы» → «💬 Мои отзывы»', async () => {
    await openWindow();
    const person = world.person('marina');
    await person.say('/start');
    await person.press('🎓 Моя учёба');

    expect(person.labels()).toContain(REVIEWS);

    await person.press(REVIEWS);

    expect(person.place().text).toContain(HUB_TITLE);
  });

  test('ментор потока с живым окном: «Мои потоки» с «➕ Создать поток» и «✍️ Написать отзывы»', async () => {
    await openWindow();
    const person = world.person('dev');
    await person.say('/start');
    await person.press('🛠️ Менторинг');

    expect(person.labels()).toEqual(expect.arrayContaining([CREATE, REVIEWS]));

    await person.press(REVIEWS);

    expect(person.place().text).toContain(HUB_TITLE);
  });

  test('модератор без роли ментора школы: «Мои потоки» без «➕ Создать поток»', async () => {
    const person = world.person('admin');
    await person.say('/start');
    const menu = person.place().text;
    await person.press('🛠️ Менторинг');

    expect(person.place().text).not.toBe(menu);
    expect(person.place().text).not.toContain(HUB_TITLE);
    expect(person.labels()).not.toContain(CREATE);
    expect(person.labels()).not.toContain(REVIEWS);
  });
});
