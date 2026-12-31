import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { ReviewRounds } from '../helpers/review-rounds';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Написать отзыв на боевой сборке бота (Марина завершила поток — окно открыто):
// - П: хаб «Моя учёба» → «✍️ Написать отзывы» → окно → адресат → ввод → окно с
//   черновиком → «✅ Готово» → «Мои отзывы» со строкой «отправлено»;
// - Н: журнал без текстов отзывов, имён и `telegramId`. Команда на экране
//   ввода перебивает ввод — механизм пакета (DISC-UI-48 `dmg-ui`), не здесь.
// Граница: тексты — снимки; короткий текст, правка черновика, листание хаба,
// чужое окно — код экранов `frontend/peer-review` и пакет `dmg-ui`; `/link`
// между людьми — `courses.e2e.test.ts`; выход в меню — `school.e2e.test.ts`;
// двери хаба — `open-school-bot-reviews.test.ts`; дело «На мне» —
// `outcome-reviews.e2e.test.ts`.

const MENTOR_TG = 1004; // «Алексей» — ментор потока
const MARINA_TG = 1007; // «Марина» — субъект новой кампании
const MARINA_USER_ID = '77777777-7777-4777-8777-777777777777';

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке

/** «Новая задача» об окне отзывов: студенту — «напиши отзывы», ментору — «отзыв о студенте». */
const NEW_CASE = '📋 Новая задача';
const WRITE_REVIEWS = '✍️ Написать отзывы';
const STUDY = '🎓 Моя учёба';
const HUB_TITLE = '💬 Мои отзывы';
const HUB_CARD = `1. Поток «${STREAM_TITLE}»`;
const TO_MENTOR = 'Ментор — Алексей';
const BACK = 'Назад';
const REVIEW_TEXT = 'Ментор объяснял терпеливо и по делу.';
const SHORT_TEXT = 'abc12';
const DONE = '✅ Готово';
const DRAFT = '📝 Отзыв записан, но ещё не отправлен.';
const SENT = '✅ Отправлено.';

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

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

  test('5. хаб → окно → адресат → ввод; «Назад» — окно; текст — окно с черновиком, ✅ у адресата; «Готово» — «Отправлено», в «Моих отзывах» — «отправлено»; слова в круге закрыты', async () => {
    await openInput(marina);
    expect(marina.last().text).toContain('✍️ Отзыв');

    await marina.press(BACK);

    expect(labelsOfLast(marina)).toContain(TO_MENTOR);
    expect(labelsOfLast(marina)).not.toContain(DONE);

    await marina.press(TO_MENTOR);
    await marina.say(REVIEW_TEXT);

    expect(marina.last().text).toContain(DRAFT);
    expect(marina.last().text).toContain('✍️ Написано: 1 из 3');
    expect(labelsOfLast(marina)).toContain(`✅ ${TO_MENTOR}`);

    await marina.press(DONE);

    expect(marina.last().text).toContain(SENT);

    await marina.press(BACK);

    expect(marina.last().text).toContain(HUB_TITLE);
    expect(marina.last().text).toContain('✅ отправлено');
    expect(labelsOfLast(marina)).toContain(`✅ ${HUB_CARD}`);
    const round = await new ReviewRounds(world.core.app).of({
      ...{ scopeId: STREAM_ID, subjectId: MARINA_USER_ID },
      fateKind: 'completed',
    });
    // Круг открыт: слов не видно, но ответ Марины закончен
    expect(round?.closed).toBeUndefined();
    expect(JSON.stringify(round)).not.toContain(REVIEW_TEXT);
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
