import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import { dayMarks, lessonPlace, roadOf } from './road.ts';

const moduleBy = (id: string) => {
  const module = mockData.modules.find((candidate) => candidate.id === id);
  if (!module) throw new Error(id);
  return module;
};
const recordBy = (id: string) => {
  const record = mockData.records.find((candidate) => candidate.id === id);
  if (!record) throw new Error(id);
  return record;
};
const core = moduleBy('core');

test('дорога поворачивает в конце каждого проекта, урок везде одной длины', () => {
  const road = roadOf(core.projects);
  expect(road.stretches.map(({ from, to }) => [from, to])).toEqual([
    [0, 12],
    [12, 4],
    [4, 13],
    [13, 5],
    [5, 13],
    [13, 1],
    [1, 13],
    [13, 4],
    [4, 10],
    [10, 6],
    [6, 12],
    [12, 5],
    [5, 9],
  ]);
  expect(road.slots).toBe(13);
});

test('дорога не выходит за левый край', () => {
  const road = roadOf(moduleBy('syntax').projects);
  expect(road.slots).toBe(14);
  for (const { from, to } of road.stretches) {
    expect(Math.min(from, to)).toBeGreaterThanOrEqual(0);
    expect(Math.max(from, to)).toBeLessThanOrEqual(road.slots);
  }
});

test('уроки идут подряд через все проекты и стоят посередине своего места', () => {
  const { stretches } = roadOf(core.projects);
  const stops = stretches.flatMap(({ stops }) => stops);
  expect(stops.map(({ index }) => index)).toEqual(stops.map((_, index) => index));
  expect(stops).toHaveLength(105);
  expect(stretches[0]?.stops[0]?.x).toBe(0.5);
  // Второй проект идёт справа налево.
  expect(stretches[1]?.stops[0]?.x).toBe(11.5);
});

test('место урока — проект и урок в нём', () => {
  expect(lessonPlace(core, 'core-p3-l2-s1')).toMatchObject({
    index: 21,
    projectNumber: 3,
    lessonInProject: 2,
  });
  expect(lessonPlace(core, null)).toBeNull();
});

test('день занятия стоит у урока, на котором занятие кончилось', () => {
  const marks = dayMarks(recordBy('timur-core'), core, 'Europe/Moscow');
  expect(marks.get(1)?.day).toBe('2026-11-23');
  expect(marks.get(20)?.day).toBe('2026-12-15');
  expect(marks.size).toBe(11);
});
