import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  completeStudent,
  makeStudentActive,
} from '../../tests/helpers/student-fate';
import { UiChatWorld } from '../../tests/helpers/ui-chat-world';
import { waitUntil } from '../../tests/helpers/wait-until';

// Двери отзывов на хабах беседы: мир `core-education` на боевой сборке,
// кампания — настоящим путём (итог студента → событие → окно). Студент с кампанией — Марина (1007): у неё и запись, и окно;
// ментор потока — 1004, админ — 1005 (кампании нет). Экраны и тексты хаба
// отзывов проверены в `frontend/peer-review`, права `canCreate` — в
// `frontend/mentoring`; здесь — что человек видит по цепочке меню → хаб.
// Остальных студентов (1003, 1008) отдельным миром не гоняем: их составы —
// в тестах кода экранов, подготовка кампании у всех одна.

const MARINA_TG = 1007;
const MENTOR_TG = 1004;
const ADMIN_TG = 1005;
const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';
const MARINA_USER_ID = '77777777-7777-4777-8777-777777777777';

const REVIEWS = '✍️ Написать отзывы';
const CREATE = '➕ Создать поток';
const HUB_TITLE = '💬 Мои отзывы';

describe('двери отзывов на хабах «Моя учёба» и «Мои потоки»', () => {
  let world: UiChatWorld;

  beforeEach(async () => {
    world = await UiChatWorld.create('reviews-doors');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Итог Марины открывает окно отзывов: кампания появляется в хранилище. */
  const openWindow = async (): Promise<void> => {
    await makeStudentActive(world.app, STUDENT_ID);
    await completeStudent(world.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_ID,
      outcome: 'advanced',
    });
    const found = () =>
      world.app.reviewCampaignRepo.findBySubject(STREAM_ID, MARINA_USER_ID);
    await waitUntil(async () => (await found()) !== undefined);
    expect(await found()).toBeDefined();
  };

  test('студент с живой кампанией: «🎓 Моя учёба» → «✍️ Написать отзывы» → «💬 Мои отзывы»', async () => {
    await openWindow();
    const person = world.person(MARINA_TG);
    await person.say('/start');
    await person.press('🎓 Моя учёба');

    expect(person.labels()).toContain(REVIEWS);

    await person.press(REVIEWS);

    expect(person.place().text).toContain(HUB_TITLE);
  });

  test('ментор потока с живой кампанией: «Мои потоки» с «➕ Создать поток» и «✍️ Написать отзывы»', async () => {
    await openWindow();
    const person = world.person(MENTOR_TG);
    await person.say('/start');
    await person.press('🛠️ Менторинг');

    expect(person.labels()).toEqual(expect.arrayContaining([CREATE, REVIEWS]));

    await person.press(REVIEWS);

    expect(person.place().text).toContain(HUB_TITLE);
  });

  test('админ без роли ментора школы: «Мои потоки» без «➕ Создать поток»', async () => {
    const person = world.person(ADMIN_TG);
    await person.say('/start');
    const menu = person.place().text;
    await person.press('🛠️ Менторинг');

    expect(person.place().text).not.toBe(menu);
    expect(person.place().text).not.toContain(HUB_TITLE);
    expect(person.labels()).not.toContain(CREATE);
    expect(person.labels()).not.toContain(REVIEWS);
  });
});
