import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  type FateKey,
  REVIEW_WINDOW_DAYS,
} from '@o-scl/domain/peer-review/contract';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { ReviewRounds } from '../helpers/review-rounds';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Отзыв от автора до читателя на сборке бота (мир `core-education`): Марина
// закончила учёбу, она и ментор пишут отзывы.
// - Д-1: до закрытия круга текста нет нигде; ответили оба — адресату одно
//   сообщение, отзыв — в потоке, у человека и в отзывах школы;
// - Д-2: polis записал, а закончить ответ не дал, и повтора не было: срок вышел —
//   текст не виден никому, а автору сказано, что время вышло.
// Путь автора по экранам — `outcome-reviews.e2e.test.ts` и
// `peer-review-write.e2e.test.ts`. Граница: подписи и карточка — снимки и код
// (`frontend/peer-review`, `frontend/app`); ночь, повтор вести, срок круга —
// `open-school-app.rounds.test.ts`.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const STREAM_ROW = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись Марины в потоке
const MARINA = '77777777-7777-4777-8777-777777777777';
const MENTOR_TG = 1004; // «Алексей» — ментор потока и адресат
const MENTOR = '44444444-4444-4444-4444-444444444444';

const ROUND = {
  ...{ scopeId: STREAM_ID, subjectId: MARINA },
  fateKind: 'completed',
} as const satisfies FateKey;
const BY_MARINA = ReviewRounds.askedId(ROUND, 'student');
const BY_MENTOR = ReviewRounds.askedId(ROUND, 'mentor');

const NEW_REVIEW = 'У тебя новый отзыв';
const READ = 'Читать отзывы';
const TIME_IS_OUT = '📋 Время для отзыва вышло.';
const REVIEW_TEXT = 'Ментор объяснял терпеливо и по делу.';

const DAY = 24 * 60 * 60 * 1000;

const linesWith = (person: SchoolPerson, words: string) =>
  person.lines().filter((line) => line.text.includes(words));

const labelsOf = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('новый отзыв (мир бота)', () => {
  let world: SchoolWorld;
  let rounds: ReviewRounds;
  let mentor: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('pr-review-chat');
    rounds = new ReviewRounds(world.core.app);
    mentor = world.person('dev');
    await makeStudentActive(world.core.app, STUDENT_ID);
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_ID,
      outcome: 'advanced',
    });
    await world.settled();
    const about = { part: 'mentor', personId: MENTOR } as const;
    await rounds.say(MARINA, BY_MARINA, { ...about, text: REVIEW_TEXT });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Отзывы школы и карточка потока глазами постороннего — гостя. */
  const shownToGuest = async (): Promise<string[]> => {
    const guest = world.person('guest');
    const shown: string[] = [];
    const see = () => shown.push(guest.last().text);
    await guest.say('/start');
    await guest.press('🏫 Школа');
    await guest.press('💬 Отзывы');
    see();
    await guest.say('/start');
    await guest.press('🏫 Школа');
    await guest.press('📚 Потоки');
    await guest.press(`🟢 ${STREAM_ROW}`);
    // Пока закрытых отзывов нет, двери к ним на карточке нет
    if (labelsOf(guest).includes('💬 Отзывы')) await guest.press('💬 Отзывы');
    see();
    return shown;
  };

  test('Д-1. ответила одна Марина — отзыва не видно; ответили оба — ментору одно сообщение, по ссылке текст и автор; отзыв в потоке и в отзывах школы', async () => {
    await rounds.finish(MARINA, BY_MARINA);
    await world.settled();
    expect(linesWith(mentor, NEW_REVIEW)).toEqual([]);
    expect((await shownToGuest()).join()).not.toContain(REVIEW_TEXT);

    // Ментор пропустил: это тоже ответ, и круг закрывается
    await rounds.finish(MENTOR, BY_MENTOR);
    await world.settled();
    expect(linesWith(mentor, NEW_REVIEW)).toHaveLength(1);
    expect(linesWith(world.person('marina'), NEW_REVIEW)).toEqual([]);

    await mentor.pressIn(NEW_REVIEW, READ);
    expect(mentor.last().text).toContain(STREAM_ROW);
    expect(mentor.last().text).toContain(REVIEW_TEXT);
    expect(mentor.last().text).toContain('Марина');
    for (const text of await shownToGuest()) {
      expect(text).toContain(REVIEW_TEXT);
    }
  });

  test('Д-2. записано, а ответ не закончен, срок вышел — текста не видит никто, Марине сказано, что время вышло', async () => {
    world.core.setNow(
      world.core.now() + REVIEW_WINDOW_DAYS.streamFate * DAY + 60 * 60 * 1000,
    );
    await rounds.closeDue();
    await world.settled();

    expect(linesWith(world.person('marina'), TIME_IS_OUT)).toHaveLength(1);
    expect(linesWith(mentor, NEW_REVIEW)).toEqual([]);
    expect((await shownToGuest()).join()).not.toContain(REVIEW_TEXT);
  });
});
