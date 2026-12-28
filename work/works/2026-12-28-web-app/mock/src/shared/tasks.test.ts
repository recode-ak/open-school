import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import { type Decision, decide, decidedText, tasksOf, type World } from './tasks.ts';

const zone = 'Asia/Almaty';
const world: World = {
  records: mockData.records,
  requests: mockData.requests,
  tasks: mockData.tasks,
  reminders: {},
  refusals: {},
};
const terms = {
  now: Date.parse(mockData.now),
  timeZone: zone,
  byId: 'aleksey',
  firstStepId: 'core-p1-l1-s1',
};
const after = (taskId: string, decision: Decision) =>
  decide(world, taskId, decision, terms);
const record = (from: World, id: string) =>
  from.records.find((candidate) => candidate.id === id);

test('очередь: давние первыми, только свои', () => {
  expect(tasksOf(world.tasks, 'aleksey').map(({ id }) => id)).toEqual([
    'task-idle-erlan',
    'task-outcome-sanzhar',
    'task-return-damir',
    'task-request-aigerim',
  ]);
  expect(tasksOf(world.tasks, 'aidar')).toEqual([]);
});

test('итог: запись кончилась, задача ушла, остальное не тронуто', () => {
  const next = after('task-outcome-sanzhar', { kind: 'outcome', outcome: 'advanced' });
  expect(record(next, 'sanzhar-core')).toMatchObject({
    status: 'advanced',
    standing: null,
    outcome: { byId: 'aleksey', nextPreference: null },
  });
  expect(tasksOf(next.tasks, 'aleksey')).toHaveLength(3);
  expect(record(next, 'erlan-core')).toBe(record(world, 'erlan-core'));
});

test('просьба вернуться: принята — учится с того же шага', () => {
  const next = after('task-return-damir', { kind: 'accept' });
  expect(record(next, 'damir-core')).toMatchObject({
    status: 'active',
    left: null,
    currentStepId: 'core-p3-l6-s2',
  });
});

test('просьба вернуться: отклонена — запись прежняя, причина сохранена', () => {
  const next = after('task-return-damir', { kind: 'decline', reason: 'Поток кончается' });
  expect(record(next, 'damir-core')?.status).toBe('abandoned');
  expect(next.refusals['damir-core']).toMatchObject({ reason: 'Поток кончается' });
  expect(tasksOf(next.tasks, 'aleksey')).toHaveLength(3);
});

test('заявка: принята — новая запись с первого шага', () => {
  const next = after('task-request-aigerim', { kind: 'accept' });
  expect(next.records.at(-1)).toMatchObject({
    personId: 'aigerim',
    streamId: 'stream-core-autumn',
    status: 'active',
    currentStepId: 'core-p1-l1-s1',
    sessions: [],
  });
  expect(next.requests).toEqual([]);
});

test('заявка: отклонена — причина остаётся человеку', () => {
  const next = after('task-request-aigerim', { kind: 'decline', reason: ' Начни с Синтаксиса ' });
  expect(next.requests[0]?.state).toMatchObject({
    status: 'declined',
    reason: 'Начни с Синтаксиса',
  });
  expect(next.records).toHaveLength(world.records.length);
});

test('отклонить без причины нельзя', () => {
  expect(() => after('task-request-aigerim', { kind: 'decline', reason: ' ' })).toThrow();
});

test('напомнить позже: день считается по школе, запись не меняется', () => {
  const later = after('task-idle-erlan', { kind: 'remind', days: 7 });
  expect(later.reminders).toEqual({ 'erlan-core': '2026-12-23' });
  expect(record(later, 'erlan-core')).toBe(record(world, 'erlan-core'));
  expect(after('task-idle-erlan', { kind: 'remind', days: null }).reminders).toEqual({
    'erlan-core': null,
  });
});

test('решение не от той задачи — ошибка', () => {
  expect(() => after('task-idle-erlan', { kind: 'accept' })).toThrow();
  expect(() => after('нет', { kind: 'accept' })).toThrow();
});

test('что решено — одной строкой', () => {
  const said = (taskId: string, decision: Decision) => {
    const task = world.tasks.find(({ id }) => id === taskId);
    if (!task) throw new Error(taskId);
    return decidedText(task, decision, terms);
  };
  expect(said('task-outcome-sanzhar', { kind: 'outcome', outcome: 'not_advanced' })).toBe(
    'итог «Пройден, но не освоен»',
  );
  expect(said('task-idle-erlan', { kind: 'remind', days: 14 })).toBe('напомним 30 декабря');
  expect(said('task-idle-erlan', { kind: 'remind', days: null })).toBe('без напоминаний');
  expect(said('task-return-damir', { kind: 'accept' })).toBe('снова в потоке');
  expect(said('task-request-aigerim', { kind: 'decline', reason: 'x' })).toBe('заявка отклонена');
});
