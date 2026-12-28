import { describe, expect, test } from 'bun:test';
import { DayWorkWords } from './day-work-words';

// Слова о сделанном за день — общие для сводок студенту и ментору: склонения,
// перечни и строки без шагов. Целиком сообщения держит снимок примеров.

const NO_TITLES = { finished: [], started: [] };

describe('DayWorkWords.amount', () => {
  test('шаги и время; времени нет — одни шаги; шагов нет — занятие', () => {
    const amount = (steps: number, minutes: number) =>
      DayWorkWords.amount({ steps, minutes });

    expect(amount(1, 60)).toBe('1 шаг, 1 ч');
    expect(amount(22, 0)).toBe('22 шага');
    expect(amount(0, 40)).toBe('занятие 40 мин');
  });
});

describe('DayWorkWords.yesterday', () => {
  test('весь день, после 22:00 и сверх вчерашней сводки', () => {
    const line = (part: 'whole' | 'late' | 'more', steps = 4) =>
      DayWorkWords.yesterday({ part, steps, minutes: 25 });

    expect(line('whole', 12)).toBe('Вчера — 12 шагов.');
    expect(line('late')).toBe('Вчера после 22:00 — 4 шага.');
    expect(line('more')).toBe('Вчера после 22:00 — ещё 4 шага.');
  });

  test('вчера без шагов — минуты занятия', () => {
    const minutes = (part: 'whole' | 'more') =>
      DayWorkWords.yesterday({ part, steps: 0, minutes: 25 });

    expect(minutes('whole')).toBe('Вчера — занятие 25 мин.');
    expect(minutes('more')).toBe('Вчера после 22:00 — ещё 25 мин.');
  });
});

describe('DayWorkWords.changed', () => {
  const lessons = (finished: string[], started: string[]) =>
    DayWorkWords.changed('урок', { finished, started });

  test('закончен и начат; только начат; ничего — строки нет', () => {
    expect(lessons(['Массивы'], ['Объекты'])).toBe(
      'Закончен урок «Массивы», начат «Объекты».',
    );
    expect(lessons([], ['Объекты'])).toBe('Начат урок «Объекты».');
    expect(DayWorkWords.changed('урок', NO_TITLES)).toBeUndefined();
  });

  test('несколько — во множественном числе, больше трёх — «и ещё N»', () => {
    expect(lessons(['А', 'Б'], ['В', 'Г'])).toBe(
      'Закончены уроки «А» и «Б», начаты «В» и «Г».',
    );
    expect(lessons(['А', 'Б', 'В', 'Г', 'Д'], [])).toBe(
      'Закончены уроки «А», «Б», «В» и ещё 2.',
    );
  });

  test('начатый проект называется проектом, начатый урок — без слова', () => {
    const projects = (finished: string[], started: string[]) =>
      DayWorkWords.changed('проект', { finished, started });

    expect(projects(['Основы'], ['Игра'])).toBe(
      'Закончен проект «Основы», начат проект «Игра».',
    );
    expect(projects(['Основы'], ['Игра', 'Поле'])).toBe(
      'Закончен проект «Основы», начаты проекты «Игра» и «Поле».',
    );
  });

  test('проекты — той же строкой', () => {
    expect(
      DayWorkWords.changed('проект', { finished: ['Игра'], started: [] }),
    ).toBe('Закончен проект «Игра».');
  });
});
