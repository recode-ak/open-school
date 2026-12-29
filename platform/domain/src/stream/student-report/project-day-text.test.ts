import { describe, expect, it } from 'bun:test';
import { ProjectDayText } from './project-day-text';
import type { ProjectWork } from './student-report.types';

// Слова записи о дне студента в цели учебного проекта: только сделанное, без
// имени и оценок, форма безличная.

const textOf = (
  steps: number,
  lessons: Partial<ProjectWork['lessons']>,
  isDone = false,
) =>
  new ProjectDayText({
    projectId: 'p1',
    steps,
    lessons: { finished: [], started: [], going: [], ...lessons },
    isDone,
  }).text();

describe('ProjectDayText', () => {
  it.each([
    [
      'урок закончен, следующий начат',
      textOf(14, { finished: ['Массивы'], started: ['Объекты'] }),
      'Закончен урок «Массивы», начат «Объекты»: 14 шагов за день.',
    ],
    [
      'закончен один урок',
      textOf(1, { finished: ['Массивы'] }),
      'Закончен урок «Массивы»: 1 шаг за день.',
    ],
    [
      'закончено несколько',
      textOf(22, { finished: ['А', 'Б'], started: ['В'] }),
      'Закончены уроки «А», «Б», начат «В»: 22 шага за день.',
    ],
    [
      'урок не закончен, хоть и начат сегодня',
      textOf(6, { started: ['Функции'] }),
      '6 шагов в уроке «Функции».',
    ],
    [
      'урок начат раньше и не закончен',
      textOf(1, { going: ['Функции'] }),
      '1 шаг в уроке «Функции».',
    ],
    [
      'шаги в двух незаконченных уроках',
      textOf(5, { going: ['А'], started: ['Б'] }),
      '5 шагов в уроках «А», «Б».',
    ],
    [
      'проект закончен последним уроком',
      textOf(9, { finished: ['Сортировка'] }, true),
      'Закончен последний урок «Сортировка», 9 шагов. Учебный проект закончен.',
    ],
    [
      'проект закончен за день несколькими уроками',
      textOf(21, { finished: ['А', 'Б'] }, true),
      'Закончены последние уроки «А», «Б», 21 шаг. Учебный проект закончен.',
    ],
  ])('%s', (_name, text, expected) => {
    expect(text).toBe(expected);
  });
});
