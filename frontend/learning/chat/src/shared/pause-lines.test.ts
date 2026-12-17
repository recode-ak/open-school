import { describe, expect, test } from 'bun:test';
import { PauseLines } from './pause-lines';

// Строки паузы: день школы — «23 дек.» (`LocalZone.shortDay`); строка вида
// «продлить» кончается одной точкой — у краткого месяца она своя («23 дек.»),
// у полного («27 мая») ставится. Тексты целиком — снимки примеров.

describe('PauseLines.now — точка конца фразы одна', () => {
  test('краткий месяц со своей точкой — вторая не ставится', () => {
    expect(PauseLines.now('2026-12-23').endsWith('23 дек.')).toBe(true);
  });

  test('месяц без сокращения — точка ставится', () => {
    expect(PauseLines.now('2027-05-27').endsWith('27 мая.')).toBe(true);
  });
});
