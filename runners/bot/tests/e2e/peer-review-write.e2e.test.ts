import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';
import type { TestApp } from '../helpers/test-app';

// Написать отзыв на боевой сборке бота (Марина завершила поток — окно открыто):
// - П: хаб «Моя учёба» → «✍️ Написать отзывы» → кампания → адресат → ввод →
//   «✅ Отзыв отправлен» → хаб со счётом написанного; одна запись нужному адресату;
// - Н: журнал без текстов отзывов, имён и `telegramId`. Команда на экране
//   ввода перебивает ввод — механизм пакета (DISC-UI-48 `dmg-ui`), не здесь.
// Граница: тексты — снимки; короткий текст, отмена ввода, листание хаба,
// карточка с одним адресатом, чужая кампания по ссылке — код экранов
// `frontend/peer-review` и пакет `dmg-ui`; `/link` между людьми —
// `courses.e2e.test.ts`; выход в меню — `school.e2e.test.ts`; двери хаба —
// `open-school-bot-reviews.test.ts`.

const MENTOR_TG = 1004; // «Алексей» — ментор потока
const MENTOR_USER_ID = '44444444-4444-4444-4444-444444444444';
const MARINA_TG = 1007; // «Марина» — субъект новой кампании
const MARINA_USER_ID = '77777777-7777-4777-8777-777777777777';

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке

/** «Новая задача» об окне отзывов: студенту — «напиши отзывы», ментору — «отзыв о подопечном». */
const NEW_CASE = '📋 Новая задача';
const WRITE_REVIEWS = '✍️ Написать отзывы';
const STUDY = '🎓 Моя учёба';
const HUB_TITLE = '💬 Мои отзывы';
const HUB_CARD = `1. Поток «${STREAM_TITLE}»`;
const TO_MENTOR = 'Ментор — Алексей';
const BACK = 'Назад';
const REVIEW_TEXT = 'Ментор объяснял терпеливо и по задаче.';
const SHORT_TEXT = 'abc12';
const SENT = '✅ Отзыв отправлен';

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** Записи отзывов хранилища, автор которых — `authorId`. */
async function reviewsBy(
  app: TestApp,
  authorId: string,
): Promise<Array<{ recipientId: string; text: string }>> {
  const rows = JSON.parse(
    await Bun.file(app.fixtures.peerReview.reviews).text(),
  ) as Array<{ authorId: string; recipientId: string; text: string }>;
  return rows.filter((row) => row.authorId === authorId);
}

/**
 * Марина завершила поток: ER открывает окно, ей и ментору приходит «📋 Новая
 * задача» об отзывах.
 * Запись Марины в мире уже `advanced` (её читает `equivalence.test.ts`), а
 * `completed` теперь публикуется только при первой постановке исхода —
 * перед итогом возвращаем запись в учёбу в копии стенда.
 */
async function completeMarina(world: SchoolWorld): Promise<void> {
  await makeStudentActive(world.core.app, STUDENT_ID);
  await completeStudent(world.core.app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM_ID,
    studentId: STUDENT_ID,
    outcome: 'advanced',
  });
  await world.settled();
  for (const key of ['marina', 'dev']) {
    const texts = world
      .person(key)
      .lines()
      .map((line) => line.text);
    expect(texts).toContainEqual(expect.stringContaining(NEW_CASE));
  }
}

/** Хаб «Мои отзывы» по двери хаба: меню → `door` («Моя учёба» или «Менторинг») → «Написать отзывы». */
async function openHub(person: SchoolPerson, door: string): Promise<void> {
  await person.say('/start');
  await person.press(door);
  await person.press(WRITE_REVIEWS);
}

/** Хаб (уже открыт) → кампания Марины → «Ментор — Алексей»: экран ввода отзыва. */
async function openInput(person: SchoolPerson): Promise<void> {
  await person.press(HUB_CARD);
  await person.press(TO_MENTOR);
}

describe('написать отзыв из хаба', () => {
  let world: SchoolWorld;
  let marina: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('pr-write-hub');
    await completeMarina(world);
    marina = world.person('marina');
    await openHub(marina, STUDY);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('5. хаб → кампания → адресат → ввод; «Назад» — кампания; текст — «✅ Отзыв отправлен», ✅ у адресата, «Назад» — хаб со счётом написанного; один отзыв нужному адресату', async () => {
    await marina.press(HUB_CARD);
    await marina.press(TO_MENTOR);
    expect(marina.last().text).toContain('✍️ Отзыв');

    await marina.press(BACK);

    expect(labelsOfLast(marina)).toContain(TO_MENTOR);

    await marina.press(TO_MENTOR);
    await marina.say(REVIEW_TEXT);

    expect(marina.last().text).toContain(SENT);
    expect(labelsOfLast(marina)).toContain(`✅ ${TO_MENTOR}`);

    await marina.press(BACK);

    expect(marina.last().text).toContain(HUB_TITLE);
    expect(marina.last().text).toMatch(/Написано: 1 из 3/);
    expect(marina.last().text).toMatch(/📅 Окно закроется через \d+ дн\./);
    const written = await reviewsBy(world.core.app, MARINA_USER_ID);
    expect(written).toHaveLength(1);
    expect(written[0]?.recipientId).toBe(MENTOR_USER_ID);
    expect(written[0]?.text).toBe(REVIEW_TEXT);
  });

  test('14. журнал без данных: ни текстов отзывов (принятого и отвергнутого), ни имени адресата, ни telegramId', async () => {
    await openInput(marina);
    await marina.say(SHORT_TEXT);
    await marina.say(REVIEW_TEXT);

    const dump = JSON.stringify(world.core.logs);
    expect(dump).not.toContain(REVIEW_TEXT);
    expect(dump).not.toContain(SHORT_TEXT);
    expect(dump).not.toContain('Алексей');
    expect(dump).not.toMatch(new RegExp(`"telegramId":\\s*${MARINA_TG}\\b`));
  });
});
