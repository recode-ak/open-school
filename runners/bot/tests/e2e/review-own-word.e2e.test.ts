import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { FateKey } from '@o-scl/domain/peer-review/contract';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { ReviewRounds } from '../helpers/review-rounds';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Записанный отзыв на сборке бота (мир `core-education`): Марина закончила учёбу и
// написала ментору и Андрею.
// - С-1: отредактировала, пока окно открыто, и ещё раз — после закрытия; на карточке —
//   только последний текст; адресату — одно сообщение;
// - С-2: ментор ответил на отзывы — ответ сразу видит любой, автору — одно сообщение.
// Граница: тексты — снимки; отказы, пределы и старые кнопки — код экранов
// (`frontend/peer-review`); ночь и гонки — `platform/domain/src/peer-review`; написать
// впервые после закрытия — `open-school-app.review-sequels.test.ts`.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_ROW = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке
const MARINA = '77777777-7777-4777-8777-777777777777';
const ANDREY = '33333333-3333-3333-3333-333333333333';
const MENTOR = '44444444-4444-4444-4444-444444444444';
const MENTOR_TG = 1004; // «Алексей» — ментор потока

const ROUND = {
  ...{ scopeId: STREAM_ID, subjectId: MARINA },
  fateKind: 'completed',
} as const satisfies FateKey;
const BY_MARINA = ReviewRounds.askedId(ROUND, 'student');
const BY_MENTOR = ReviewRounds.askedId(ROUND, 'mentor');

const FIRST = 'Ментор объяснял терпеливо и по делу.';
const SECOND = 'Ментор объяснял терпеливо, но отвечал не сразу.';
const THIRD = 'Ментор отвечал не сразу, зато разбирал каждый вопрос.';
const TO_ANDREY = 'Андрей помогал всей группе с проектом.';
const ANSWER = 'Спасибо! Со второй недели отвечал быстрее.';

const EDIT = '✏️ Редактировать';
const REPLY = '💬 Ответить';
const EDIT_REPLY = '✏️ Редактировать ответ';
const NEXT = 'След. ▶️';
const REVISED_NOTE = 'Отзыв о тебе отредактирован';
const REPLY_NOTE = 'На твой отзыв ответили';

const linesWith = (person: SchoolPerson, words: string) =>
  person.lines().filter((line) => line.text.includes(words));

const labelsOf = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('записанный отзыв (мир бота)', () => {
  let world: SchoolWorld;
  let rounds: ReviewRounds;
  let marina: SchoolPerson;
  let mentor: SchoolPerson;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('review-own-word');
    rounds = new ReviewRounds(world.core.app);
    marina = world.person('marina');
    mentor = world.person('dev');
    guest = world.person('guest');
    await makeStudentActive(world.core.app, STUDENT_ID);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_ID,
      outcome: 'advanced',
    });
    await world.settled();
    const toMentor = { part: 'mentor', personId: MENTOR } as const;
    const toAndrey = { part: 'classmates', personId: ANDREY } as const;
    await rounds.say(MARINA, BY_MARINA, { ...toMentor, text: FIRST });
    await rounds.say(MARINA, BY_MARINA, { ...toAndrey, text: TO_ANDREY });
    await rounds.finish(MARINA, BY_MARINA);
    await world.settled();
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Ментор пропустил: ответили оба, и круг закрыт. */
  const closeRound = async () => {
    await rounds.finish(MENTOR, BY_MENTOR);
    await world.settled();
  };

  /** Карточка в отзывах потока, где есть `words`. */
  const toCard = async (person: SchoolPerson, words: string) => {
    await person.say('/start');
    await person.press('🏫 Школа');
    await person.press('📚 Потоки');
    await person.press(`🟢 ${STREAM_ROW}`);
    await person.press('💬 Отзывы');
    while (!person.last().text.includes(words)) await person.press(NEXT);
    return person.last().text;
  };

  test('С-1. отредактировала до закрытия и после: на карточке только последний текст; ментору одно сообщение, повтор молчит', async () => {
    await marina.say('/start');
    await marina.press('🎓 Моя учёба');
    await marina.press('✍️ Написать отзывы');
    await marina.press(`✅ 1. Поток «${STREAM_ROW}»`);
    await marina.press(`${EDIT}: Алексей`);
    expect(marina.last().text).toContain(FIRST);
    await marina.say(SECOND);
    await world.settled();
    expect(linesWith(mentor, REVISED_NOTE)).toEqual([]);

    await closeRound();
    expect(await toCard(guest, SECOND)).not.toContain(FIRST);

    for (const before of [SECOND, THIRD]) {
      await toCard(marina, before);
      await marina.press(EDIT);
      await marina.say(THIRD);
      await world.settled();
    }
    expect(linesWith(mentor, REVISED_NOTE)).toHaveLength(1);

    expect(await toCard(guest, THIRD)).not.toContain(SECOND);
    expect(labelsOf(guest)).not.toContain(EDIT);
    expect(await toCard(guest, TO_ANDREY)).toContain('Андрей');
  });

  test('С-2. ментор ответил на отзывы: ответ сразу видит любой, Марине одно сообщение, повтор молчит', async () => {
    await closeRound();

    for (const press of [REPLY, EDIT_REPLY]) {
      await toCard(mentor, FIRST);
      await mentor.press(press);
      await mentor.say(ANSWER);
      await world.settled();
      expect(linesWith(marina, REPLY_NOTE)).toHaveLength(1);
    }

    expect(await toCard(guest, FIRST)).toContain(ANSWER);
    expect(labelsOf(guest)).not.toContain(REPLY);
  });
});
