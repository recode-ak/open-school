import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StudentAr } from './student/student.ar';
import { completed, issued, MINUTE, stored } from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudentPlaceDqs } from './student-place.dqs';

// Место студента в программе на момент: урок, на котором он остановился, номерами
// проекта в программе и урока в проекте. Программа: проект «Основы» — «Массивы»
// (шаги 1, 2) и «Объекты» (3); проект «Игра» — «Поле» (4).

const AT = Date.UTC(2026, 11, 29, 17);
const step = (n: number) => testUuid(n);
const lesson = (n: number, lessonTitle: string, ...steps: number[]) => ({
  lessonId: testUuid(100 + n),
  lessonTitle,
  stepIds: steps.map(step),
});
const PROGRAM = [
  {
    projectId: testUuid(201),
    projectTitle: 'Основы',
    lessons: [lesson(1, 'Массивы', 1, 2), lesson(2, 'Объекты', 3)],
  },
  {
    projectId: testUuid(202),
    projectTitle: 'Игра',
    lessons: [lesson(3, 'Поле', 4)],
  },
];

const did = (n: number, at = AT - MINUTE) =>
  completed(step(n), at - MINUTE, at);
const placeOf = (steps: StudentState['steps']) =>
  new StudentPlaceDqs(
    PROGRAM,
    StudentAr.restore(stored('active', { steps })),
  ).at(AT);

describe('StudentPlaceDqs.at', () => {
  it('открытый шаг решает место: урок закончен, выдан шаг следующего — место в следующем', () => {
    expect(placeOf([did(1), did(2), issued(step(3), AT - MINUTE)])).toEqual({
      status: 'lesson',
      project: 1,
      projects: 2,
      lesson: 2,
      lessons: 2,
      lessonTitle: 'Объекты',
    });
  });

  it('проект закончен — место в следующем: номер урока считается заново', () => {
    expect(
      placeOf([did(1), did(2), did(3), issued(step(4), AT - MINUTE)]),
    ).toMatchObject({ project: 2, lesson: 1, lessons: 1 });
  });

  it('шаг, доделанный после момента, места не меняет; выданный после — тоже', () => {
    expect(
      placeOf([
        completed(step(2), AT - MINUTE, AT + MINUTE),
        issued(step(3), AT + MINUTE),
      ]),
    ).toMatchObject({ lesson: 1, lessonTitle: 'Массивы' });
  });

  it('открытого шага нет — урок последнего пройденного', () => {
    expect(
      placeOf([did(3, AT - 5 * MINUTE), did(1, AT - 9 * MINUTE)]),
    ).toMatchObject({ lessonTitle: 'Объекты' });
  });

  it('пройдены все шаги — программа пройдена; последний доделан позже — ещё нет', () => {
    const three = [did(1), did(2), did(3)];

    expect(placeOf([...three, did(4)])).toEqual({ status: 'programDone' });
    expect(
      placeOf([...three, completed(step(4), AT - MINUTE, AT)]),
    ).toMatchObject({ status: 'lesson', project: 2 });
  });

  it('шагов программы у студента нет — места нет', () => {
    expect(placeOf([])).toBeUndefined();
    expect(placeOf([did(9)])).toBeUndefined();
  });
});
