import { describe, expect, test } from 'bun:test';
import { ParticipationText } from './participation-text';

// Сводка участия на карточке человека — строка на каждое участие, которое
// есть, в порядке «студент, ментор, автор»; числа со склонением. У автора
// считаются только курсы: модули в сводке не называются.

describe('ParticipationText — строки сводки', () => {
  test('участия нет — строк нет', () => {
    expect(ParticipationText.lines({})).toEqual([]);
  });

  test('порядок студент, ментор, автор — какой бы ни была запись', () => {
    const lines = ParticipationText.lines({
      author: { courses: 1 },
      mentor: 3,
      student: 2,
    });

    expect(lines).toHaveLength(3);
    expect(lines[0]?.startsWith('🎓')).toBe(true);
    expect(lines[0]).toContain('2');
    expect(lines[1]?.startsWith('🧭')).toBe(true);
    expect(lines[1]).toContain('3');
    expect(lines[2]?.startsWith('✍️')).toBe(true);
    expect(lines[2]).toContain('1');
  });

  test('вид не получен — слова вместо числа, на своём месте', () => {
    expect(
      ParticipationText.lines({ author: { courses: 1 } }, [
        'student',
        'mentor',
      ]),
    ).toEqual([
      '🎓 Студент: [данные не получены]',
      '🧭 Ментор: [данные не получены]',
      '✍️ Автор: 1 курс',
    ]);
  });

  test.each([
    [1, '1 поток'],
    [5, '5 потоков'],
    [21, '21 поток'],
    [12, '12 потоков'],
  ] as const)('потоков %p — «%s»', (count, words) => {
    expect(ParticipationText.lines({ student: count })).toEqual([
      `🎓 Студент: ${words}`,
    ]);
  });

  test.each([
    [1, '1 курс'],
    [2, '2 курса'],
    [5, '5 курсов'],
    [21, '21 курс'],
  ] as const)('курсов %p — «✍️ Автор: %s»', (courses, words) => {
    expect(ParticipationText.lines({ author: { courses } })).toEqual([
      `✍️ Автор: ${words}`,
    ]);
  });
});
