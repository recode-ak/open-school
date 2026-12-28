import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { StudentRecord } from '../../data/mock.types.ts';
import { feedOf } from './feed.ts';

const core = mockData.modules.find(({ id }) => id === 'core');
if (!core) throw new Error('core');
const recordOf = (id: string): StudentRecord => {
  const found = mockData.records.find((record) => record.id === id);
  if (!found) throw new Error(id);
  return found;
};

test('лента Марины: новые дни сверху, пауза — в день, когда взята', () => {
  const feed = feedOf(recordOf('marina-core'), core, 'Asia/Almaty');
  expect(feed.days.map(({ day }) => day)).toEqual([
    '2026-12-15',
    '2026-12-14',
    '2026-12-12',
    '2026-12-10',
    '2026-12-08',
    '2026-12-05',
    '2026-12-03',
  ]);
  expect(feed.days[0]?.items[0]?.kind).toBe('pause');
  const session = feed.days[1]?.items[0];
  if (session?.kind !== 'session') throw new Error('нет занятия');
  expect(session.steps).toHaveLength(4);
  expect(feed.fromStart).toBe(false);
});

test('день — по часам человека', () => {
  const feed = feedOf(recordOf('timur-core'), core, 'Europe/Moscow');
  expect(feed.days[0]?.day).toBe('2026-12-15');
  expect(feed.fromStart).toBe(true);
});

test('в занятии видно, какие уроки и проекты в нём пройдены', () => {
  const feed = feedOf(recordOf('sanzhar-core'), core, 'Asia/Almaty');
  const last = feed.days[0]?.items[0];
  if (last?.kind !== 'session') throw new Error('нет занятия');
  expect(last.projects.map(({ id }) => id)).toEqual(['core-p13']);
  expect(last.lessons.length).toBeGreaterThan(0);
});
