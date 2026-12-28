import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { ModuleInfo, StudentRecord } from '../../data/mock.types.ts';
import { progressOf, sessionFacts, studyOf } from './facts.ts';
import { formatRoute, parseRoute, partOf } from './route.ts';
import { clockTime, daysAgo, dayWords } from './time.ts';
import { duration, steps } from './words.ts';

const lesson = (id: string, size: number) => ({
  id,
  title: id,
  estimatedMinutes: 10,
  steps: Array.from({ length: size }, (_, index) => ({
    id: `${id}-${index + 1}`,
    title: '',
    kind: 'text' as const,
    content: null,
  })),
});
const project = (id: string, ...lessons: ReturnType<typeof lesson>[]) => ({
  id,
  title: id,
  goal: '',
  result: '',
  lessons,
});
const module: ModuleInfo = {
  id: 'm',
  title: 'm',
  description: '',
  goal: '',
  result: '',
  projects: [
    project('p1', lesson('a', 2), lesson('b', 3)),
    project('p2', lesson('c', 1)),
  ],
};

test('место в программе: номера шага, урока, проекта и сколько пройдено', () => {
  const progress = progressOf(module, 'b-2');
  expect(progress.current).toMatchObject({
    stepNumber: 2,
    lessonNumber: 2,
    projectNumber: 1,
    index: 3,
  });
  expect(progress.following?.step.id).toBe('b-3');
  expect(progress).toMatchObject({
    stepsDone: 3,
    stepsTotal: 6,
    lessonsDone: 1,
    lessonsTotal: 3,
    projectsDone: 0,
    projectsTotal: 2,
    stepsLeftInLesson: 2,
  });
  expect(progress.nextLesson?.lesson.id).toBe('c');
  expect(progress.nextProject?.id).toBe('p2');
});

test('программа пройдена: всё посчитано, текущего нет', () => {
  expect(progressOf(module, null)).toMatchObject({
    current: null,
    following: null,
    stepsDone: 6,
    lessonsDone: 3,
    projectsDone: 2,
  });
});

test('последний шаг модуля: дальше ничего нет', () => {
  const progress = progressOf(module, 'c-1');
  expect(progress.following).toBeNull();
  expect(progress.nextLesson).toBeNull();
  expect(progress.projectsDone).toBe(1);
});

test('шага нет в модуле — ошибка, а не ноль', () => {
  expect(() => progressOf(module, 'нет')).toThrow();
});

const late = Date.parse('2026-12-16T00:30:00+05:00');
const now = Date.parse('2026-12-16T21:10:00+05:00');

test('день — по часам человека, а не школы', () => {
  expect(clockTime(now, 'Europe/Moscow')).toBe('19:10');
  expect(daysAgo(late, now, 'Asia/Almaty')).toBe(0);
  expect(daysAgo(late, now, 'Europe/Moscow')).toBe(1);
  expect(dayWords(late, now, 'Europe/Moscow')).toBe('вчера');
  expect(
    dayWords(Date.parse('2026-12-01T12:00:00+05:00'), now, 'Asia/Almaty'),
  ).toBe('1 декабря');
});

const recordOf = (id: string): StudentRecord => {
  const found = mockData.records.find((record) => record.id === id);
  if (!found) throw new Error(id);
  return found;
};

test('Аружан: занятие закрылось само, вернуть можно до срока', () => {
  const record = recordOf('aruzhan-core');
  const study = studyOf(record, now);
  if (study.kind !== 'returnable') throw new Error(study.kind);
  expect(sessionFacts(study.session, now)).toMatchObject({
    minutes: 53,
    stepsDone: 4,
  });
  expect(studyOf(record, study.until).kind).toBe('ready');
});

test('идущее занятие: за десять минут до закрытия — напоминание', () => {
  const record: StudentRecord = {
    ...recordOf('timur-core'),
    sessions: [
      {
        id: 's',
        startedAt: '2026-12-16T21:10:00+05:00',
        closed: null,
        completed: [],
      },
    ],
  };
  const at = (minutes: number, resumed: number | null = null) =>
    studyOf(record, now + minutes * 60_000, resumed);
  expect(at(49)).toMatchObject({ closingSoon: false, minutesLeft: 11 });
  expect(at(50)).toMatchObject({ closingSoon: true, minutesLeft: 10 });
  expect(at(50, now + 45 * 60_000)).toMatchObject({ minutesLeft: 55 });
});

test('адрес разбирается обратно, чужой ведёт на вход', () => {
  const route = {
    concept: 'a',
    personId: 'timur',
    screen: 'lesson',
    stepId: 'core-p3-l2-s1',
    itemId: null,
    program: true,
  } as const;
  expect(parseRoute(formatRoute(route))).toEqual(route);
  const card = partOf(route, { screen: 'student', itemId: 'erlan-core' });
  expect(formatRoute(card)).toBe('#/a/timur/student/erlan-core');
  expect(parseRoute(formatRoute(card))).toEqual(card);
  expect(parseRoute('#/a/timur/нет')).toBeNull();
  expect(parseRoute('')).toBeNull();
});

test('слова с числами', () => {
  expect([1, 3, 5, 21].map(steps)).toEqual([
    '1\u00a0шаг',
    '3\u00a0шага',
    '5\u00a0шагов',
    '21\u00a0шаг',
  ]);
  expect(duration(0)).toBe('меньше минуты');
  expect(duration(65)).toBe('1\u00a0час 5\u00a0минут');
});
