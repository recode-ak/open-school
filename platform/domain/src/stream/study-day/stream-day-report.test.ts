import { describe, expect, it } from 'bun:test';
import { StreamDayReport } from './stream-day-report';
import type { StudentWork, StudyWork } from './study-day.types';

// Слова записи потока в polis: сколько человек занималось и что сделано.
// Без имён, оценок и сравнений, форма безличная.

const work = (extra: Partial<StudyWork> = {}): StudyWork => ({
  steps: 1,
  minutes: 15,
  lessons: { finished: [], started: [] },
  projects: { finished: [], started: [] },
  ...extra,
});
const students = (...list: StudyWork[]): StudentWork[] =>
  list.map((it, n) => ({ studentId: `s${n}`, userId: `u${n}`, work: it }));
const titles = (n: number) => Array.from({ length: n }, (_, i) => `Урок ${i}`);
const textOf = (...list: StudyWork[]) =>
  new StreamDayReport(students(...list)).text();

describe('StreamDayReport', () => {
  it('образец рамки: четверо, три урока, один проект начат', () => {
    const lessons = (n: number) => ({ finished: titles(n), started: [] });

    expect(
      textOf(
        work({ lessons: lessons(2) }),
        work({ lessons: lessons(1) }),
        work({ projects: { finished: [], started: ['Игра'] } }),
        work(),
      ),
    ).toBe(
      'Занимались четверо. Закончено три урока, начат один учебный проект.',
    );
  });

  it('никто не занимался — записи нет', () => {
    expect(textOf()).toBeUndefined();
  });

  it('минуты — сумма по всем; вышел ноль — их нет: polis ноль не примет', () => {
    const minutesOf = (...list: number[]) =>
      new StreamDayReport(
        students(...list.map((minutes) => work({ minutes }))),
      ).minutes();

    expect(minutesOf(100, 0, 40)).toBe(140);
    expect(minutesOf(0, 0)).toBeUndefined();
    expect(minutesOf()).toBeUndefined();
  });

  it.each([
    [1, 'Занимался один человек.'],
    [2, 'Занимались двое.'],
    [10, 'Занимались десятеро.'],
    [11, 'Занимались 11 человек.'],
    [21, 'Занимался 21 человек.'],
    [22, 'Занимались 22 человека.'],
  ])('занимавшихся %i', (count, head) => {
    const list = Array.from({ length: count }, () => work({ steps: 0 }));

    expect(textOf(...list)).toBe(head);
  });

  it('уроков и проектов не закончено и не начато — сколько шагов', () => {
    expect(textOf(work({ steps: 3 }), work({ steps: 2 }))).toBe(
      'Занимались двое. Сделано 5 шагов.',
    );
  });

  it.each([
    [1, 'Закончен один урок.'],
    [2, 'Закончено два урока.'],
    [5, 'Закончено пять уроков.'],
    [11, 'Закончено 11 уроков.'],
    [21, 'Закончен 21 урок.'],
    [22, 'Закончено 22 урока.'],
  ])('уроков закончено %i', (count, tail) => {
    const lessons = { finished: titles(count), started: [] };

    expect(textOf(work({ lessons }))).toBe(`Занимался один человек. ${tail}`);
  });

  it('уроки и проекты вместе: закончено, начато', () => {
    const projects = { finished: ['Сайт'], started: ['Игра', 'Бот'] };

    expect(textOf(work({ projects }))).toBe(
      'Занимался один человек. Закончен один учебный проект, начато два учебных проекта.',
    );
  });

  it('начаты только уроки — сколько начато', () => {
    const lessons = { finished: [], started: ['Объекты'] };

    expect(textOf(work({ lessons }))).toBe(
      'Занимался один человек. Начат один урок.',
    );
  });
});
