import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { StudentRecord } from '../../data/mock.types.ts';
import { headline, openSignOf, signOf, signText, streamGroups } from './stream.ts';

const zone = 'Asia/Almaty';
const now = Date.parse(mockData.now);
const recordOf = (id: string): StudentRecord => {
  const found = mockData.records.find((record) => record.id === id);
  if (!found) throw new Error(id);
  return found;
};
const text = (id: string) => signText(signOf(recordOf(id)), now, zone);
const groups = streamGroups('stream-core-autumn', mockData);
const people = (key: keyof typeof groups) =>
  groups[key].map(({ personId }) => personId);

test('поток разложен по причинам', () => {
  expect(people('waiting')).toEqual(['sanzhar', 'damir', 'aigerim']);
  expect(people('silent')).toEqual(['erlan']);
  expect(people('paused')).toEqual(['marina']);
  expect(people('studying')).toEqual([
    'kamila',
    'ilyas',
    'aruzhan',
    'aidar',
    'timur',
    'bekzat',
    'polina',
  ]);
  expect(people('left')).toEqual(['viktoria']);
  expect(people('finished')).toEqual([]);
});

test('каждый человек потока стоит в одной группе', () => {
  const all = Object.values(groups).flatMap((rows) =>
    rows.map(({ personId }) => personId),
  );
  expect(new Set(all).size).toBe(all.length);
  expect(all).toHaveLength(13);
});

test('у ждущих — задача, у молчащего — своя', () => {
  expect(groups.waiting.map(({ task }) => task?.kind)).toEqual([
    'outcome-due',
    'return-request',
    'enrollment-request',
  ]);
  expect(groups.silent[0]?.task?.kind).toBe('student-idle');
});

test('что случилось — словами школы', () => {
  expect(text('erlan-core')).toBe('Без занятий: 11\u00a0дней');
  expect(text('kamila-core')).toBe('Темп ниже, чем у группы');
  expect(text('marina-core')).toBe('Пауза по 21 декабря');
  expect(text('ilyas-core')).toBe('Занимается сейчас');
  expect(text('sanzhar-core')).toBe('Программа пройдена, ждёт итога');
  expect(text('timur-core')).toBe('Занятие вчера');
  expect(text('viktoria-core')).toBe('Без занятий, запись закрыта 18 ноября');
  expect(text('damir-core')).toBe('Уход по своему решению 19 ноября');
  expect(text('aidar-syntax')).toBe('Модуль пройден');
});

test('занятие в паузе снимает её: человек занимается', () => {
  const marina = recordOf('marina-core');
  const back: StudentRecord = {
    ...marina,
    pauses: marina.pauses.map((pause) => ({
      ...pause,
      ended: { at: mockData.now, by: 'study' },
    })),
  };
  expect(signOf(back).kind).toBe('studied');
});

test('одна строка о потоке', () => {
  expect(headline(3, 1)).toBe('Трое ждут тебя, один молчит');
  expect(headline(1, 0)).toBe('Один ждёт тебя');
  expect(headline(0, 2)).toBe('Двое молчат');
  expect(headline(0, 0)).toBe('Никто не пропал');
});

test('всем, кроме ментора, — без сравнений и счёта пропущенных дней', () => {
  const open = (id: string) =>
    signText(openSignOf(recordOf(id)), Date.parse(mockData.now), mockData.schoolTimeZone);
  expect(open('erlan-core')).toBe('Занятие 5 декабря');
  expect(open('kamila-core')).toStartWith('Занятие');
  expect(open('marina-core')).toBe('Пауза по 21 декабря');
  expect(open('viktoria-core')).toBe('Без занятий, запись закрыта 18 ноября');
});
