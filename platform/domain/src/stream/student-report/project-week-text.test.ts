import { describe, expect, it } from 'bun:test';
import { ProjectWeekText } from './project-week-text';
import type { ProjectWork } from './student-report.types';

// Слова записи о неделе студента в цели учебного проекта: какие уроки
// закончены. Главное — первым предложением, без имени и оценок, форма безличная.

const textOf = (
  steps: number,
  lessons: Partial<ProjectWork['lessons']>,
  isDone = false,
) =>
  new ProjectWeekText({
    projectId: 'p1',
    steps,
    lessons: { finished: [], started: [], going: [], ...lessons },
    isDone,
  }).text();

describe('ProjectWeekText', () => {
  it.each([
    [
      'закончено несколько; начатый не называем',
      textOf(34, { finished: ['Массивы', 'Циклы', 'Функции'], started: ['А'] }),
      'Закончено три урока, 34 шага. Уроки: «Массивы», «Циклы», «Функции».',
    ],
    [
      'закончен один',
      textOf(12, { finished: ['Массивы'] }),
      'Закончен урок «Массивы», 12 шагов.',
    ],
    [
      'слабая неделя: ничего не закончено — той же формой',
      textOf(3, { going: ['Массивы'] }),
      '3 шага в уроке «Массивы».',
    ],
    [
      'шаги в двух незаконченных уроках',
      textOf(5, { going: ['А'], started: ['Б'] }),
      '5 шагов в уроках «А», «Б».',
    ],
    [
      'проект закончен несколькими уроками',
      textOf(21, { finished: ['А', 'Б'] }, true),
      'Учебный проект закончен. За неделю — два урока, 21 шаг: «А», «Б».',
    ],
    [
      'проект закончен последним уроком',
      textOf(9, { finished: ['Сортировка'] }, true),
      'Учебный проект закончен. За неделю — урок «Сортировка», 9 шагов.',
    ],
  ])('%s', (_name, text, expected) => {
    expect(text).toBe(expected);
  });
});
