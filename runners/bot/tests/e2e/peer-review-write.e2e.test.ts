import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { type BotPerson, BotWorld } from '../helpers/bot-world';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';
import type { TestApp } from '../helpers/test-app';
import { waitUntil } from '../helpers/wait-until';

// Написать отзыв на боевой сборке бота (Марина завершила поток — окно открыто):
// - П: хаб «Моя учёба» → «✍️ Написать отзывы» → кампания → адресат → ввод →
//   «✅ Отзыв отправлен» → хаб с метриками; одна запись нужному адресату;
// - Н: `/start` на экране ввода уводит в меню — следующий текст в отзыв не
//   попадает; журнал без текстов отзывов, имён и `telegramId`.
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

const INVITE_TITLE = 'Отзывы по потоку';
const WRITE_REVIEWS = '✍️ Написать отзывы';
const STUDY = '🎓 Моя учёба';
const HUB_TITLE = '💬 Мои отзывы';
const HUB_CARD = `1. Поток «${STREAM_TITLE}»`;
const TO_MENTOR = 'Ментор — Алексей';
const BACK = 'Назад';
const REVIEW_TEXT = 'Ментор объяснял терпеливо и по делу.';
const SHORT_TEXT = 'abc12';
const SENT = '✅ Отзыв отправлен';
/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: BotPerson) =>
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
 * Марина завершила поток: ER открывает окно, приглашения уходят ей и ментору.
 * Запись Марины в мире уже `advanced` (её читает `equivalence.test.ts`), а
 * `completed` теперь публикуется только при первой постановке исхода —
 * перед итогом возвращаем запись в учёбу в копии стенда.
 */
async function completeMarina(world: BotWorld): Promise<void> {
  await makeStudentActive(world.app, STUDENT_ID);
  await completeStudent(world.app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM_ID,
    studentId: STUDENT_ID,
    outcome: 'advanced',
  });
  await waitUntil(
    () =>
      world
        .person(MARINA_TG)
        .lines()
        .some((line) => line.text.includes(INVITE_TITLE)) &&
      world
        .person(MENTOR_TG)
        .lines()
        .some((line) => line.text.includes(INVITE_TITLE)),
  );
  await Bun.sleep(QUIET_MS);
}

/** Хаб «Мои отзывы» по двери хаба: меню → `door` («Моя учёба» или «Менторинг») → «Написать отзывы». */
async function openHub(person: BotPerson, door: string): Promise<void> {
  await person.say('/start');
  await person.press(door);
  await person.press(WRITE_REVIEWS);
}

/** Хаб (уже открыт) → кампания Марины → «Ментор — Алексей»: экран ввода отзыва. */
async function openInput(person: BotPerson): Promise<void> {
  await person.press(HUB_CARD);
  await person.press(TO_MENTOR);
}

describe('написать отзыв из хаба', () => {
  let world: BotWorld;
  let marina: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('pr-write-hub');
    await completeMarina(world);
    marina = world.person(MARINA_TG);
    await openHub(marina, STUDY);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('5. хаб → кампания → адресат → ввод; «Назад» — кампания; текст — «✅ Отзыв отправлен», ✅ у адресата, «Назад» — хаб с метриками; один отзыв нужному адресату', async () => {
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
    expect(marina.last().text).toMatch(/Метрики: 1\/3 \(\d+ дн\.\)/);
    const written = await reviewsBy(world.app, MARINA_USER_ID);
    expect(written).toHaveLength(1);
    expect(written[0]?.recipientId).toBe(MENTOR_USER_ID);
    expect(written[0]?.text).toBe(REVIEW_TEXT);
  });

  test('8. на экране ввода /start — меню беседы; текст после этого — «Выбери вариант.», в отзыв не попадает', async () => {
    await openInput(marina);

    await marina.say('/start');

    expect(marina.last().text).toContain('Привет, Марина');
    expect(labelsOfLast(marina)).toContain(STUDY);

    await marina.say(REVIEW_TEXT);

    expect(marina.last().text).toBe('Выбери вариант.');
    expect(await reviewsBy(world.app, MARINA_USER_ID)).toEqual([]);
  });

  test('14. журнал без данных: ни текстов отзывов (принятого и отвергнутого), ни имени адресата, ни telegramId', async () => {
    await openInput(marina);
    await marina.say(SHORT_TEXT);
    await marina.say(REVIEW_TEXT);

    const dump = JSON.stringify(world.logger.records);
    expect(dump).not.toContain(REVIEW_TEXT);
    expect(dump).not.toContain(SHORT_TEXT);
    expect(dump).not.toContain('Алексей');
    expect(dump).not.toMatch(new RegExp(`"telegramId":\\s*${MARINA_TG}\\b`));
  });
});
