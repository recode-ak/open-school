import { describe, expect, test } from 'bun:test';
import { DayWorkWords } from './day-work-words';

// Слова о сделанном за день — для сводок студенту и ментору: склонения и
// перечни. Целиком сообщения держит снимок примеров.

const NOTHING = { finished: [], started: [] };

describe('DayWorkWords.amount', () => {
  test('шаги и время; времени нет — одни шаги; шагов нет — так и сказано', () => {
    const amount = (steps: number, minutes: number) =>
      DayWorkWords.amount({ steps, minutes });

    expect(amount(1, 60)).toBe('1 шаг, 1 ч');
    expect(amount(22, 0)).toBe('22 шага');
    expect(amount(0, 40)).toBe('без шагов, 40 мин');
  });
});

describe('DayWorkWords.changes', () => {
  const changes = (work: Partial<Parameters<typeof DayWorkWords.changes>[0]>) =>
    DayWorkWords.changes({ lessons: NOTHING, projects: NOTHING, ...work });

  test('сначала законченное, потом начатое; проект — раньше урока', () => {
    expect(
      changes({
        lessons: { finished: ['Массивы'], started: ['Поле'] },
        projects: { finished: ['Основы'], started: ['Игра'] },
      }),
    ).toEqual([
      'закончен проект «Основы»',
      'закончен урок «Массивы»',
      'начат проект «Игра»',
      'начат урок «Поле»',
    ]);
  });

  test('несколько — во множественном числе, больше трёх — «и ещё N»', () => {
    expect(
      changes({
        lessons: { finished: ['А', 'Б', 'В', 'Г', 'Д'], started: ['Е', 'Ж'] },
      }),
    ).toEqual([
      'закончены уроки «А», «Б», «В» и ещё 2',
      'начаты уроки «Е» и «Ж»',
    ]);
  });

  test('ничего не закончено и не начато — урок, который идёт; нет и его — пусто', () => {
    expect(changes({ lesson: 'Функции' })).toEqual(['идёт урок «Функции»']);
    expect(
      changes({
        lesson: 'Функции',
        lessons: { finished: ['Циклы'], started: [] },
      }),
    ).toEqual(['закончен урок «Циклы»']);
    expect(changes({})).toEqual([]);
  });
});
