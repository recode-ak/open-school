import { describe, expect, test } from 'bun:test';
import { WeekWorkWords } from './week-work-words';

// Слова о неделе — для сводок студенту и ментору. Целиком сообщения держит
// снимок примеров.

describe('WeekWorkWords.head — какая неделя', () => {
  const week = (firstDay: string, lastDay: string) =>
    WeekWorkWords.head({ firstDay, lastDay, streamTitle: 'Основы JS' });

  test('один месяц — называем его раз, через границу — оба', () => {
    expect(week('2026-12-21', '2026-12-27')).toEqual([
      '📊 Итог недели',
      '',
      'Неделя: 21–27 декабря',
      'Поток: «Основы JS»',
    ]);
    expect(week('2026-12-28', '2027-01-03')[2]).toBe(
      'Неделя: 28 декабря – 3 января',
    );
    expect(week('2027-02-01', '2027-02-07')[2]).toBe('Неделя: 1–7 февраля');
  });
});

describe('WeekWorkWords.place', () => {
  test('проект и урок номерами; программа пройдена — так и сказано', () => {
    expect(
      WeekWorkWords.place({
        status: 'lesson',
        project: 2,
        projects: 6,
        lesson: 1,
        lessons: 8,
        lessonTitle: 'Циклы',
      }),
    ).toBe('проект 2/6, урок 1/8');
    expect(WeekWorkWords.place({ status: 'programDone' })).toBe(
      'программа пройдена',
    );
  });
});
