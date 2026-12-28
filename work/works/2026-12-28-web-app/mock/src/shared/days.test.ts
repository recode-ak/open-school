import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import { studyDays } from './days.ts';

const zone = 'Asia/Almaty';
const now = Date.parse(mockData.now);
const daysOf = (id: string, count = 14) => {
  const record = mockData.records.find((candidate) => candidate.id === id);
  const module = mockData.modules.find(({ id: key }) => key === 'core');
  if (!record || !module) throw new Error(id);
  return studyDays(record, module, now, zone, count);
};
const marks = (id: string, count?: number) =>
  daysOf(id, count)
    .map(({ mark }) => mark[0])
    .join('');

test('окно кончается сегодняшним днём', () => {
  const days = daysOf('timur-core');
  expect(days).toHaveLength(14);
  expect(days.at(0)?.day).toBe('2026-12-03');
  expect(days.at(-1)?.day).toBe('2026-12-16');
});

test('день с занятием и день без него', () => {
  // 3, 7, 8, 10, 13, 15 декабря
  expect(marks('timur-core')).toBe('snnnssnsnnsnsn');
  expect(daysOf('timur-core').at(0)?.steps).toBe(8);
});

test('у пропавшего занятия кончились, а не «не получены»', () => {
  // Последнее — 5 декабря
  expect(marks('erlan-core')).toBe('nnsnnnnnnnnnnn');
});

test('пауза видна со следующего дня после последнего занятия', () => {
  // 14 декабря занятие, 15-го взята пауза
  expect(marks('marina-core').slice(-3)).toBe('spp');
});

test('что было до первого занятия в журнале, неизвестно', () => {
  // У Бекзата журнал начинается 11 декабря и не с первого шага
  expect(marks('bekzat-core')).toBe('uuuuuuuusnsnsn');
});

test('до записи в поток дней нет', () => {
  expect(daysOf('timur-core', 30).filter(({ mark }) => mark === 'before')).toHaveLength(4);
});

test('после ухода дней нет', () => {
  expect(marks('damir-core')).toBe('a'.repeat(14));
});
