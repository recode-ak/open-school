import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import type { RoundInProgress } from './course-round.types';
import { OpenCourseRoundsDqs } from './open-course-rounds.dqs';

// Ход открытых кругов школы → анкеты желающих среди них.

const [PERSON, OTHER, COURSE, SECOND] = [1, 2, 3, 4].map((n) =>
  testUuid(n),
) as [string, string, string, string];
const T0 = Date.UTC(2026, 11, 1, 10);
const HOUR = 60 * 60 * 1000;

const progress = (
  name: string,
  over: Partial<RoundInProgress> = {},
  asked: Partial<RoundInProgress['asked'][number]> = {},
): RoundInProgress => ({
  ...{ roundId: testUuid(name), openedAt: T0 },
  occasion: { kind: 'course-wish', key: COURSE, label: 'Анкета курса' },
  asked: [
    {
      ...{ askedId: testUuid(`${name}:asked`), personId: PERSON, left: 3 },
      ...asked,
    },
  ],
  ...over,
});
const roundIds = (rounds: readonly { readonly roundId: string }[]) =>
  rounds.map(({ roundId }) => roundId);

describe('OpenCourseRoundsDqs', () => {
  it('анкета человека на курс: строка, сколько осталось, с какого мига простой', () => {
    const rounds = new OpenCourseRoundsDqs([
      progress('чужая', {}, { personId: OTHER }),
      progress('другой курс', {
        occasion: { kind: 'course-wish', key: SECOND, label: 'Анкета курса' },
      }),
      progress('отзывы', {
        occasion: { kind: 'study-ended', key: COURSE, label: 'Учёба' },
      }),
      progress('своя', {}, { lastSavedAt: T0 + HOUR }),
    ]);

    expect(rounds.of(PERSON, COURSE)).toEqual({
      ...{ roundId: testUuid('своя'), askedId: testUuid('своя:asked') },
      ...{ personId: PERSON, courseId: COURSE, left: 3 },
      ...{ openedAt: T0, idleSince: T0 + HOUR },
    });
    expect(rounds.of(OTHER, SECOND)).toBeUndefined();
  });

  it('ничего не ответил — простой считают от открытия', () => {
    const rounds = new OpenCourseRoundsDqs([progress('своя')]);

    expect(rounds.of(PERSON, COURSE)?.idleSince).toBe(T0);
  });

  it('идёт ли круг: отзывы — не анкета желающего', () => {
    const rounds = new OpenCourseRoundsDqs([
      progress('своя'),
      progress('отзывы', {
        occasion: { kind: 'study-ended', key: COURSE, label: 'Учёба' },
      }),
    ]);

    expect(rounds.has(testUuid('своя'))).toBe(true);
    expect(rounds.has(testUuid('отзывы'))).toBe(false);
  });

  it('перенесённые среди своих не числятся, а человеку находятся', () => {
    const rounds = new OpenCourseRoundsDqs([
      progress('прежняя'),
      progress('новая'),
    ]);
    const isMoved = (round: { readonly askedId: string }) =>
      round.askedId === testUuid('прежняя:asked');

    expect(roundIds(rounds.own(isMoved))).toEqual([testUuid('новая')]);
    expect(roundIds(rounds.olderThanHour(T0 + HOUR, isMoved))).toEqual([
      testUuid('новая'),
    ]);
    expect(rounds.of(PERSON, COURSE)?.roundId).toBe(testUuid('прежняя'));
    expect(rounds.has(testUuid('прежняя'))).toBe(true);
  });

  it('старше часа — от открытия, а не от ответа; ровно час — уже да', () => {
    const rounds = new OpenCourseRoundsDqs([
      progress('старая', {}, { lastSavedAt: T0 + HOUR }),
      progress('новая', { openedAt: T0 + 1 }),
    ]);

    expect(roundIds(rounds.olderThanHour(T0 + HOUR, () => false))).toEqual([
      testUuid('старая'),
    ]);
  });
});
