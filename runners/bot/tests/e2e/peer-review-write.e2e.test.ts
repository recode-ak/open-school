import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { ReviewWordsScreenDef } from '@o-scl/ui';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { ReviewRounds } from '../helpers/review-rounds';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Написать отзыв на боевой сборке бота (Марина завершила поток — окно открыто):
// - П: хаб «Моя учёба» → «✍️ Написать отзывы» → окно → ввод о менторе → окно с
//   итогом → ввод о соученике → «Назад» → «Мои отзывы» со строкой «готово»;
// - сообщение следом за записью или «Пропустить» не ложится отзывом о другом человеке;
// - Н: журнал без текстов отзывов, имён и `telegramId`. Команда на экране
//   ввода перебивает ввод — механизм пакета (DISC-UI-48 `dmg-ui`), не здесь.
// Граница: тексты — снимки; короткий текст, правка записанного, листание хаба,
// чужое окно — код экранов `frontend/peer-review` и пакет `dmg-ui`; `/link`
// между людьми — `courses.e2e.test.ts`; выход в меню — `school.e2e.test.ts`;
// двери хаба — `open-school-bot-reviews.test.ts`; дело «На мне» —
// `outcome-reviews.e2e.test.ts`.

const MENTOR_TG = 1004; // «Алексей» — ментор потока
const MARINA_TG = 1007; // «Марина» — субъект новой кампании
const MARINA_USER_ID = '77777777-7777-4777-8777-777777777777';
const MENTOR_USER_ID = '44444444-4444-4444-4444-444444444444';

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке

/** «Новая задача» об окне отзывов: студенту — «напиши отзывы», ментору — «отзыв о студенте». */
const NEW_CASE = '📋 Новая задача';
const WRITE_REVIEWS = '✍️ Написать отзывы';
const STUDY = '🎓 Моя учёба';
const HUB_TITLE = '💬 Мои отзывы';
const HUB_CARD = `1. Поток «${STREAM_TITLE}»`;
const TO_MENTOR = '✍️ Написать: Алексей';
const TO_PEER = '✍️ Написать: Андрей';
const BACK = 'Назад';
const REVIEW_TEXT = 'Ментор объяснял терпеливо и по делу.';
const MORE_TEXT = 'И ещё: всегда отвечал на вопросы вечером.';
const MENTOR_TEXT = 'Марина доводит задачи до конца.';
const SHORT_TEXT = 'abc12';
/** Ответ на текст, которого экран не ждёт (пакет `dmg-ui`). */
const NOT_ACCEPTED = 'Сейчас я не жду текста, поэтому сообщение не принято';
const SKIP = '⏭ Пропустить';
const TO_ROUND = '↩️ К окну отзывов';
const WRITTEN = ReviewWordsScreenDef.notes.written.label;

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

/** Хаб (уже открыт) → кампания Марины → «Написать: Алексей»: экран ввода отзыва. */
async function openInput(person: SchoolPerson): Promise<void> {
  await person.press(HUB_CARD);
  await person.press(TO_MENTOR);
}

/** Круг Марины: завершила поток. */
const ROUND = {
  ...{ scopeId: STREAM_ID, subjectId: MARINA_USER_ID },
  fateKind: 'completed',
} as const;

/** Ментор написал о Марине и закончил: дальше круг держит только она. */
async function answerAsMentor(world: SchoolWorld): Promise<void> {
  const rounds = new ReviewRounds(world.core.app);
  const askedId = ReviewRounds.askedId(ROUND, 'mentor');
  await rounds.say(MENTOR_USER_ID, askedId, {
    ...{ part: 'student', personId: MARINA_USER_ID, text: MENTOR_TEXT },
  });
  await rounds.finish(MENTOR_USER_ID, askedId);
  await world.settled();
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

  test('5. хаб → окно → ввод о менторе; «Назад» — окно; текст — записан, снова окно, и ненаписанный соученик — первая кнопка; о соученике пропускать нечего, в «Моих отзывах» — «готово»; слова в круге закрыты', async () => {
    await openInput(marina);
    expect(marina.last().text).toContain('👤 Ментор: Алексей');

    await marina.press(BACK);

    expect(labelsOfLast(marina)).toContain(TO_MENTOR);

    await marina.press(TO_MENTOR);
    await marina.say(REVIEW_TEXT);

    expect(marina.last().text).toContain(WRITTEN);
    expect(marina.last().text).toContain('✍️ Написано: Алексей.');
    const [first = ''] = labelsOfLast(marina);
    expect(first).toBe(TO_PEER);

    await marina.press(first);
    expect(marina.last().text).toContain('👤 Одногруппник: Андрей');
    expect(labelsOfLast(marina)).not.toContain(SKIP);
    await marina.press(TO_ROUND);

    expect(marina.last().text).toContain('✍️ Написано: Алексей.');
    expect(labelsOfLast(marina)).toContain('✏️ Редактировать: Алексей');

    await openHub(marina, STUDY);

    expect(marina.last().text).toContain(HUB_TITLE);
    expect(marina.last().text).toContain('✅ готово');
    expect(labelsOfLast(marina)).toContain(`✅ ${HUB_CARD}`);
    const round = await new ReviewRounds(world.core.app).of(ROUND);
    // Круг открыт: слов не видно, но ответ Марины закончен
    expect(round?.closed).toBeUndefined();
    expect(JSON.stringify(round)).not.toContain(REVIEW_TEXT);
  });

  test.each([
    ['круг открыт', async () => {}],
    ['ментор уже ответил — с этим отзывом круг закрыт', answerAsMentor],
  ] as const)(
    '6. два сообщения подряд о менторе (%s): второе не отзыв о соученике — не принято, и человеку это сказано',
    async (_, before) => {
      await before(world);
      await openInput(marina);

      await Promise.all([marina.say(REVIEW_TEXT), marina.say(MORE_TEXT)]);

      const texts = marina.lines().map(({ text }) => text);
      expect(texts).toContainEqual(expect.stringContaining(NOT_ACCEPTED));
      const mine = ReviewRounds.askedId(ROUND, 'student');
      const rounds = new ReviewRounds(world.core.app);
      expect(await rounds.saidBy(MARINA_USER_ID, mine)).toEqual([
        MENTOR_USER_ID,
      ]);
      expect(JSON.stringify(await rounds.of(ROUND))).not.toContain(MORE_TEXT);
    },
  );

  test('7. «Пропустить» о менторе и сообщение следом: ни о ком не записано, человеку сказано, что не принято', async () => {
    await openInput(marina);

    await Promise.all([marina.press(SKIP), marina.say(MORE_TEXT)]);

    const texts = marina.lines().map(({ text }) => text);
    expect(texts).toContainEqual(expect.stringContaining(NOT_ACCEPTED));
    expect(texts).not.toContainEqual(expect.stringContaining(WRITTEN));
    const mine = ReviewRounds.askedId(ROUND, 'student');
    const rounds = new ReviewRounds(world.core.app);
    expect(await rounds.saidBy(MARINA_USER_ID, mine)).toEqual([]);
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
