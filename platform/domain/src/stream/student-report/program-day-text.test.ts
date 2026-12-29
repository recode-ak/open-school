import { describe, expect, it } from 'bun:test';
import { ProgramDayText } from './program-day-text';
import type { ProgramDay, ProgramProject } from './student-report.types';

// Слова записи о дне в цели студента: место в программе и сделанное, без имени
// и оценок, форма безличная.

const project = (
  number: number,
  title: string,
  passed = 0,
): ProgramProject => ({ number, title, lessons: { passed, total: 9 } });
const [intro, basics, game] = [
  project(1, 'Введение', 9),
  project(2, 'Основы', 4),
  project(3, 'Игра'),
];

const textOf = (
  steps: number,
  touched: Partial<ProgramDay['touched']>,
  isDone = false,
) =>
  new ProgramDayText({
    projects: 6,
    steps,
    touched: { finished: [], started: [], going: [], ...touched },
    isDone,
  }).text();

describe('ProgramDayText', () => {
  it.each([
    [
      'проект идёт',
      textOf(14, { going: [basics] }),
      'Проект 2 из 6 «Основы»: 14 шагов, пройдено 4 урока из 9.',
    ],
    [
      'проект начат, пройден один урок',
      textOf(21, { started: [project(2, 'Основы', 1)] }),
      'Проект 2 из 6 «Основы»: 21 шаг, пройден 1 урок из 9.',
    ],
    [
      'пройденных уроков ещё нет — о них молчим',
      textOf(5, { started: [game] }),
      'Проект 3 из 6 «Игра»: 5 шагов.',
    ],
    [
      'проект закончен, следующий начат',
      textOf(22, { finished: [intro], started: [basics] }),
      'Закончен проект 1 из 6 «Введение», начат проект 2 «Основы»: 22 шага.',
    ],
    [
      'проект закончен, следующий не начат',
      textOf(9, { finished: [intro] }),
      'Закончен проект 1 из 6 «Введение»: 9 шагов.',
    ],
    [
      'закончено несколько',
      textOf(40, { finished: [intro, basics], started: [game] }),
      'Закончены проекты 1 «Введение» и 2 «Основы» из 6, начат проект 3 «Игра»: 40 шагов.',
    ],
    [
      'шаги в двух незаконченных — в порядке программы',
      textOf(3, { going: [basics], started: [project(1, 'Введение')] }),
      'Проекты 1 «Введение» и 2 «Основы» из 6: 3 шага.',
    ],
    [
      'программа пройдена',
      textOf(9, { finished: [project(6, 'Игра', 9)] }, true),
      'Закончен проект 6 из 6 «Игра»: 9 шагов. Программа пройдена.',
    ],
  ])('%s', (_name, text, expected) => {
    expect(text).toBe(expected);
  });
});
