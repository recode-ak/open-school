import { describe, expect, it } from 'bun:test';
import type { ProjectDay } from './student-report.types';
import { StudentReportText } from './student-report-text';

// Слова записи о дне студента в цели учебного проекта: только сделанное, без
// имени и оценок, форма безличная.

const textOf = (
  steps: number,
  lessons: Partial<ProjectDay['lessons']>,
  isDone = false,
) =>
  new StudentReportText({
    projectId: 'p1',
    steps,
    lessons: { finished: [], started: [], going: [], ...lessons },
    isDone,
  }).text();

describe('StudentReportText', () => {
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
      '6 шагов урока «Функции», урок ещё не закончен.',
    ],
    [
      'урок начат раньше и не закончен',
      textOf(1, { going: ['Функции'] }),
      '1 шаг урока «Функции», урок ещё не закончен.',
    ],
    [
      'шаги в двух незаконченных уроках',
      textOf(5, { going: ['А'], started: ['Б'] }),
      '5 шагов уроков «А», «Б», они ещё не закончены.',
    ],
    [
      'проект сделан последним уроком',
      textOf(9, { finished: ['Сортировка'] }, true),
      'Закончен последний урок «Сортировка», 9 шагов. Учебный проект сделан.',
    ],
    [
      'проект сделан за день несколькими уроками',
      textOf(21, { finished: ['А', 'Б'] }, true),
      'Закончены последние уроки «А», «Б», 21 шаг. Учебный проект сделан.',
    ],
  ])('%s', (_name, text, expected) => {
    expect(text).toBe(expected);
  });
});
