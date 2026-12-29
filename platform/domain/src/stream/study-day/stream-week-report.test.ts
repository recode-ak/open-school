import { describe, expect, it } from 'bun:test';
import { StreamWeekReport } from './stream-week-report';
import type { StudyWork } from './study-day.types';

// Слова записи о неделе группы в проекте потока: сколько занимались и что
// закончено. Без имён, минут и «N из M». Числа словами — `StreamDayReport`.

const titles = (n: number) => Array.from({ length: n }, (_, i) => `Урок ${i}`);
const work = (
  steps: number,
  finishedLessons = 0,
  finishedProjects = 0,
): StudyWork => ({
  steps,
  minutes: 90,
  lessons: { finished: titles(finishedLessons), started: ['Начатый'] },
  projects: { finished: titles(finishedProjects), started: ['Начатый'] },
});
const textOf = (...list: StudyWork[]) =>
  new StreamWeekReport(
    list.map((it, n) => ({ studentId: `s${n}`, userId: `u${n}`, work: it })),
  ).text();

describe('StreamWeekReport', () => {
  it.each([
    [
      'образец раскладки: уроки и проект; начатое не называем',
      textOf(work(20, 3, 1), work(10, 1), work(4)),
      'Занимались трое. Закончено четыре урока и один учебный проект.',
    ],
    [
      'закончены только уроки',
      textOf(work(20, 1)),
      'Занимался один человек. Закончен один урок.',
    ],
    [
      'ничего не закончено — сколько шагов',
      textOf(work(3), work(2)),
      'Занимались двое. Сделано 5 шагов.',
    ],
    [
      'занимались без шагов — только сколько людей',
      textOf(work(0), work(0)),
      'Занимались двое.',
    ],
  ])('%s', (_name, text, expected) => {
    expect(text).toBe(expected);
  });

  it('никто не занимался — записи нет', () => {
    expect(textOf()).toBeUndefined();
  });
});
