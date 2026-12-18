import { describe, expect, test } from 'bun:test';
import { PauseLines } from './pause-lines';

// Строки паузы: день школы — «23 дек.» (`LocalZone.shortDay`), в конце
// фразы — одна точка (`LocalZone.sentenceEnd`, тесты — `local-zone.test.ts`).
// Здесь — что строка вида «продлить» её берёт. Тексты целиком — снимки.

describe('PauseLines.now — день в конце фразы', () => {
  test('месяц без сокращения — точка ставится', () => {
    expect(PauseLines.now('2027-05-27').endsWith('27 мая.')).toBe(true);
  });
});

describe('PauseLines.mentorExtend — строка о менторе у продления', () => {
  test('паузу кончило занятие — строки нет, даже если домен дал дни ментора: «как было» ему ничего не шлёт (SC-7)', () => {
    expect(
      PauseLines.mentorExtend({
        ended: 'study',
        mentorFromLastDay: '2027-05-27',
        mentorToldLastDay: '2027-05-20',
      }),
    ).toEqual([]);
  });
});
