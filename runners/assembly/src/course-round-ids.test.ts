import { describe, expect, test } from 'bun:test';
import { CourseRoundIds } from './course-round-ids';

// id круга — адрес в данных: по нему школа узнаёт свой круг и перенесённую
// анкету. Образцы записаны с формулы: сменится строка — заведутся вторые круги.

const PERSON = '77777777-7777-4777-8777-777777777777';
const COURSE = '29adc3be-873e-47ec-aa30-61f5e6e25d4e';
const OLD = '11111111-1111-4111-8111-111111111111';
const attempt = (n: number) =>
  CourseRoundIds.attempt({ personId: PERSON, courseId: COURSE, n });

describe('CourseRoundIds', () => {
  test('попытка: повтор даёт те же id, следующая — другие; образец держится', () => {
    expect(attempt(1)).toEqual(attempt(1));
    expect(attempt(2).roundId).not.toBe(attempt(1).roundId);
    expect(attempt(2).askedId).not.toBe(attempt(1).askedId);
    expect({ ...attempt(1) }).toEqual({
      roundId: '2c02622a-ce3b-8013-aadf-b775af42cc08',
      askedId: 'f690de26-91e9-86dc-aef3-35599aa67378',
    });
  });

  test('перенесённая: строка — сам id анкеты, круг — из него; образец держится', () => {
    expect({ ...CourseRoundIds.moved(OLD) }).toEqual({
      roundId: '56c354a1-94e7-8308-8292-6332b7afb0ae',
      askedId: OLD,
    });
  });

  test('перенесённую узнают по паре id: ни даты, ни отметки о переносе не нужно', () => {
    expect(CourseRoundIds.isMoved(CourseRoundIds.moved(OLD))).toBe(true);
    expect(CourseRoundIds.isMoved(attempt(1))).toBe(false);
    // Чужой круг с тем же id строки — не перенос
    expect(CourseRoundIds.isMoved({ ...attempt(1), askedId: OLD })).toBe(false);
  });

  test('id перенесённой не достаётся новой попытке, даже из той же строки', () => {
    const { roundId } = attempt(1);
    const seeds = [PERSON, COURSE, `${PERSON}:${COURSE}:1`, roundId];
    const moved = seeds.map((seed) => CourseRoundIds.moved(seed).roundId);

    expect(moved).not.toContain(roundId);
    expect(moved).not.toContain(attempt(1).askedId);
  });
});
