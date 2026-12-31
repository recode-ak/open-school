import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { FateKey } from '@o-scl/domain/peer-review/contract';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { ReviewRounds } from '../helpers/review-rounds';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Отзыв после «Готово» на сборке бота (мир `core-education`): Марина закончила
// учёбу и написала ментору и Андрею.
// - С-1: исправила, пока окно открыто, и ещё раз — после закрытия; прежние тексты
//   видны отдельным ходом, черновик до «Готово» — нигде; адресату — одно сообщение;
// - С-2: сняла отзыв ментору — отметка вместо текста, отзыв Андрею цел, о снятии
//   не пишут; потом написала заново;
// - С-3: ментор дописал своё — его сразу видит любой, автору — одно сообщение.
// Граница: тексты — снимки; отказы, пределы и старые кнопки — код экранов
// (`frontend/peer-review`); ночь и гонки — `platform/domain/src/peer-review`.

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

const DRAFT = 'Черновик, которого никто не увидит.';
const FIRST = 'Ментор объяснял терпеливо и по делу.';
const SECOND = 'Ментор объяснял терпеливо, но отвечал не сразу.';
const THIRD = 'Ментор отвечал не сразу, зато разбирал каждый вопрос.';
const TO_ANDREY = 'Андрей помогал всей группе с проектом.';
const WORD = 'Спасибо! Со второй недели отвечал быстрее.';

const WINDOW = '✏️ Исправить или снять';
const REVISE = '✏️ Исправить: Алексей';
const TAKE_BACK = '🚫 Снять';
const AGAIN = '✍️ Написать заново: Алексей';
const PAST = '🕓 Прежний текст';
const OWN_WORD = '✍️ Дописать своё';
const REVISE_WORD = '✍️ Исправить своё';
const NEXT = 'След. ▶️';
const REVISED_NOTE = 'Изменён отзыв о тебе';
const WORD_NOTE = 'дописали своё';

const linesWith = (person: SchoolPerson, words: string) =>
  person.lines().filter((line) => line.text.includes(words));

const labelsOf = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('отзыв после «Готово» (мир бота)', () => {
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
    await rounds.say(MARINA, BY_MARINA, { ...toMentor, text: DRAFT });
    await rounds.say(MARINA, BY_MARINA, { ...toMentor, text: FIRST });
    await rounds.say(MARINA, BY_MARINA, { ...toAndrey, text: TO_ANDREY });
    await rounds.finish(MARINA, BY_MARINA);
    await world.settled();
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Ментору написать нечего: молчаливое «Готово» закрывает круг. */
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

  /** Окно отзывов Марины — с её же карточки. */
  const toWindow = async (words: string) => {
    await toCard(marina, words);
    await marina.press(WINDOW);
  };

  test('С-1. исправила до закрытия и после: на карточке последний текст, прежние — отдельным ходом, черновика нет нигде; ментору одно сообщение, повтор молчит', async () => {
    await marina.say('/start');
    await marina.press('🎓 Моя учёба');
    await marina.press('✍️ Написать отзывы');
    await marina.press(`✅ 1. Поток «${STREAM_ROW}»`);
    await marina.press(REVISE);
    expect(marina.last().text).toContain(FIRST);
    await marina.say(SECOND);
    await world.settled();
    expect(linesWith(mentor, REVISED_NOTE)).toEqual([]);

    await closeRound();
    expect(await toCard(guest, SECOND)).not.toContain(FIRST);

    await toWindow(SECOND);
    for (const _ of ['правка', 'повтор']) {
      await marina.press(REVISE);
      await marina.say(THIRD);
      await world.settled();
    }
    expect(linesWith(mentor, REVISED_NOTE)).toHaveLength(1);

    const card = await toCard(guest, THIRD);
    expect(card).toContain('изменён');
    expect(card).not.toContain(SECOND);
    expect(labelsOf(guest)).not.toContain(WINDOW);
    await guest.press(PAST);
    const before = [guest.last().text];
    while (labelsOf(guest).includes(NEXT)) {
      await guest.press(NEXT);
      before.push(guest.last().text);
    }
    expect(before).toHaveLength(2);
    expect(before.join()).toContain(FIRST);
    expect(before.join()).toContain(SECOND);
    expect(before.join()).not.toContain(DRAFT);
  });

  test('С-2. сняла отзыв ментору: отметка вместо текста, прежний — отдельным ходом, отзыв Андрею цел, о снятии не пишут; потом написала заново', async () => {
    await closeRound();
    await toWindow(FIRST);

    await marina.press(TAKE_BACK);
    expect(marina.last().text).toContain('Алексей');
    expect(marina.last().text).toContain('Прежний текст останется виден всем.');
    expect(await toCard(guest, FIRST)).not.toContain('снят');
    await marina.press(TAKE_BACK);
    await world.settled();

    expect(labelsOf(marina)).toContain(AGAIN);
    expect(linesWith(mentor, REVISED_NOTE)).toEqual([]);
    expect(await toCard(guest, 'Отзыв снят')).not.toContain(FIRST);
    await guest.press(PAST);
    expect(guest.last().text).toContain(FIRST);
    expect(await toCard(guest, TO_ANDREY)).not.toContain('снят');

    await marina.press(AGAIN);
    await marina.say(THIRD);
    await world.settled();
    expect(await toCard(guest, THIRD)).not.toContain('Отзыв снят');
    expect(linesWith(mentor, REVISED_NOTE)).toHaveLength(1);
  });

  test('С-3. ментор дописал своё: его сразу видит любой, Марине одно сообщение, повтор молчит', async () => {
    await closeRound();

    await toCard(mentor, FIRST);
    await mentor.press(OWN_WORD);
    await mentor.say(WORD);
    await world.settled();

    const card = await toCard(guest, FIRST);
    expect(card).toContain(WORD);
    expect(labelsOf(guest)).not.toContain(OWN_WORD);
    expect(linesWith(marina, WORD_NOTE)).toHaveLength(1);

    await toCard(mentor, FIRST);
    await mentor.press(REVISE_WORD);
    await mentor.say(WORD);
    await world.settled();
    expect(linesWith(marina, WORD_NOTE)).toHaveLength(1);
  });
});
