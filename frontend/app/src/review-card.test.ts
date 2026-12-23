import { describe, expect, test } from 'bun:test';
import type {
  ReviewDirection,
  ReviewOccasions,
  ReviewSnapshot,
} from '@o-scl/domain/peer-review/contract';
import { ReviewCardOf } from './review-card';

// Одна сборка карточки отзыва из снимка, повода, имён и потока: шапка повода,
// роли автора и адресата из направления отзыва, статус автора-студента — исход
// в снимке, адресата — итог повода, если он его субъект. Статус одногруппника
// по составу потока держат тесты экрана отзывов потока
// (`frontend/peer-review/logic/src/read-scope-reviews/scope-reviews.scode.test.ts`);
// здесь состав не передаётся — как в профиле. Чтений нет: их делает код экрана.

type Occasion = ReviewOccasions['occasions'][number];

const OWNER = '00000000-0000-4000-8000-0000000c0001';
const VIEWER = '00000000-0000-4000-8000-0000000c0002';
const MENTOR = '00000000-0000-4000-8000-0000000c0003';
const AUTHOR = '00000000-0000-4000-8000-0000000c0004';
const STREAM_START = Date.UTC(2026, 7, 1, 4);
const SETTLED_AT = Date.UTC(2026, 8, 20, 10);

/** Снимок отзыва студента `AUTHOR` о менторе; поверх — `extra`. */
const reviewOf = (
  n: number,
  extra: Partial<ReviewSnapshot> = {},
): ReviewSnapshot => ({
  reviewId: `00000000-0000-4000-8000-0000000a000${n}`,
  scopeId: `00000000-0000-4000-8000-0000000b000${n}`,
  campaignId: `00000000-0000-4000-8000-0000000d000${n}`,
  authorId: AUTHOR,
  direction: 'student_mentor',
  authorOutcome: 'completed_passed',
  text: `Отзыв номер ${n}`,
  createdAt: SETTLED_AT + n * 86_400_000,
  ...extra,
});

const namesOf = (names: ReadonlyMap<string, string>) => ({
  nameOf: (uuid: string) => names.get(uuid),
});

const NAMES = namesOf(
  new Map([
    [AUTHOR, 'Иван Студент'],
    [OWNER, 'Марина Иванова'],
    [MENTOR, 'Алексей Ментор'],
  ]),
);

const STREAM = { title: 'JS Core — Поток 1', startDate: STREAM_START };

/** Повод: итог студента `AUTHOR` — он же субъект; ментор потока — `MENTOR`. */
const occasionOf = (extra: Partial<Occasion> = {}): Occasion => ({
  campaignId: reviewOf(1).campaignId,
  context: 'stream_fate',
  scopeId: reviewOf(1).scopeId,
  subjectId: AUTHOR,
  subjectOutcome: 'completed_passed',
  mentorId: MENTOR,
  openedAt: SETTLED_AT,
  ...extra,
});

const cardOf = (
  recipientId: string,
  review = reviewOf(1),
  occasion: Occasion = occasionOf(),
) => new ReviewCardOf({ recipientId, review }, occasion);

/** Карточка отзыва, у которого повод не найден. */
const cardWithoutOccasion = (recipientId: string) =>
  new ReviewCardOf({ recipientId, review: reviewOf(1) }, undefined);

describe('карточка отзыва — люди для чтения имён', () => {
  test('автор, адресат и ментор повода — каждый один раз', () => {
    const people = cardOf(OWNER).people;

    expect([...people].sort()).toEqual([AUTHOR, MENTOR, OWNER].sort());
  });

  test('ментор повода — он же адресат: в списке один раз', () => {
    const people = cardOf(MENTOR).people;

    expect([...people].sort()).toEqual([AUTHOR, MENTOR].sort());
  });

  test('повода нет — автор и адресат', () => {
    const people = cardWithoutOccasion(OWNER).people;

    expect([...people].sort()).toEqual([AUTHOR, OWNER].sort());
  });
});

describe('карточка отзыва — шапка повода', () => {
  test('повод есть: контекст, поток, ментор, начало учёбы — старт потока, итог', () => {
    const card = cardOf(OWNER).build(NAMES, [], STREAM);

    expect(card.occasion).toStrictEqual({
      context: 'stream_fate',
      stream: 'JS Core — Поток 1',
      mentor: 'Алексей Ментор',
      studiedFrom: STREAM_START,
      settledAt: SETTLED_AT,
    });
  });

  test('повода нет — шапки нет', () => {
    const card = cardWithoutOccasion(OWNER).build(NAMES, [], STREAM);

    expect(Object.keys(card)).not.toContain('occasion');
  });

  test('поток стартовал позже итога — поток назван, начала учёбы нет', () => {
    const late = { title: STREAM.title, startDate: SETTLED_AT + 1 };

    const card = cardOf(OWNER).build(NAMES, [], late);

    expect(card.occasion).toStrictEqual({
      context: 'stream_fate',
      stream: 'JS Core — Поток 1',
      mentor: 'Алексей Ментор',
      settledAt: SETTLED_AT,
    });
  });

  test('поток стартовал ровно в момент итога — начало учёбы есть', () => {
    const same = { title: STREAM.title, startDate: SETTLED_AT };

    const card = cardOf(OWNER).build(NAMES, [], same);

    expect(card.occasion?.studiedFrom).toBe(SETTLED_AT);
  });

  test('потока нет — ни названия, ни начала учёбы', () => {
    const card = cardOf(OWNER).build(NAMES);

    expect(card.occasion).toStrictEqual({
      context: 'stream_fate',
      mentor: 'Алексей Ментор',
      settledAt: SETTLED_AT,
    });
  });
});

describe('карточка отзыва — автор и адресат', () => {
  test.each([
    ['student_mentor', 'student', 'mentor'],
    ['mentor_student', 'mentor', 'student'],
    ['student_student', 'student', 'student'],
  ] as const)(
    'направление %s: автор — %s, адресат — %s',
    (direction: ReviewDirection, author, recipient) => {
      const review = reviewOf(1, { direction });

      const card = cardOf(OWNER, review).build(NAMES, [], STREAM);

      expect(card.author.role).toBe(author);
      expect(card.recipient.role).toBe(recipient);
    },
  );

  test('автор-студент: статус — исход из снимка отзыва', () => {
    const review = reviewOf(1, { authorOutcome: 'dropped' });

    const card = cardOf(OWNER, review).build(NAMES, [], STREAM);

    expect(card.author).toStrictEqual({
      name: 'Иван Студент',
      role: 'student',
      status: 'dropped',
    });
  });

  test('автор-ментор: статуса нет', () => {
    const review = reviewOf(1, {
      direction: 'mentor_student',
      authorId: MENTOR,
      authorOutcome: undefined,
    });

    const card = cardOf(AUTHOR, review).build(NAMES, [], STREAM);

    expect(card.author).toStrictEqual({
      name: 'Алексей Ментор',
      role: 'mentor',
    });
  });

  test('адресат — студент, по чьему итогу открыт повод: статус — итог повода', () => {
    const review = reviewOf(1, {
      direction: 'mentor_student',
      authorId: MENTOR,
    });
    const occasion = occasionOf({
      subjectId: OWNER,
      subjectOutcome: 'completed_not_passed',
    });

    const card = cardOf(OWNER, review, occasion).build(NAMES, [], STREAM);

    expect(card.recipient).toStrictEqual({
      name: 'Марина Иванова',
      role: 'student',
      status: 'completed_not_passed',
    });
  });

  test('адресат — другой студент потока (не субъект повода): статуса нет', () => {
    const review = reviewOf(1, { direction: 'student_student' });

    const card = cardOf(VIEWER, review).build(NAMES, [], STREAM);

    expect(card.recipient).toStrictEqual({ role: 'student' });
  });

  test('адресат-ментор: статуса нет', () => {
    const card = cardOf(MENTOR).build(NAMES, [], STREAM);

    expect(card.recipient).toStrictEqual({
      name: 'Алексей Ментор',
      role: 'mentor',
    });
  });

  test('имя не найдено — поля name нет у автора, адресата и ментора повода', () => {
    const card = cardOf(OWNER).build(namesOf(new Map()), [], STREAM);

    expect(card.author).toStrictEqual({
      role: 'student',
      status: 'completed_passed',
    });
    expect(card.recipient).toStrictEqual({ role: 'mentor' });
    expect(Object.keys(card.occasion ?? {})).not.toContain('mentor');
  });
});
