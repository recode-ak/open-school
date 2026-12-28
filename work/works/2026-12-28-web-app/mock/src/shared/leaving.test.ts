import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { StudentRecord } from '../../data/mock.types.ts';
import { studyOf } from './facts.ts';
import { askBack, inStudentGroup, leave, returnOf, reviewsUntil } from './leaving.ts';
import { signOf, signText, streamGroups } from './stream.ts';
import { decide, type World } from './tasks.ts';

const zone = 'Asia/Almaty';
const now = Date.parse(mockData.now);
const world: World = {
  records: mockData.records,
  requests: mockData.requests,
  tasks: mockData.tasks,
  reminders: { 'erlan-core': '2026-12-23' },
  refusals: {},
};
const recordIn = (from: World, id: string): StudentRecord => {
  const found = from.records.find((record) => record.id === id);
  if (!found) throw new Error(id);
  return found;
};
const taskKinds = (from: World, recordId: string) =>
  from.tasks
    .filter((task) => 'recordId' in task && task.recordId === recordId)
    .map(({ kind }) => kind);
const back = (from: World, id: string, status: 'enrolling' | 'running' | 'finished' = 'running') =>
  returnOf(from, recordIn(from, id), status);
const answer = (from: World, decision: Parameters<typeof decide>[2]) => {
  const task = from.tasks.find(
    (candidate) => candidate.kind === 'return-request' && candidate.recordId === 'erlan-core',
  );
  return decide(from, task?.id ?? '', decision, {
    now,
    timeZone: zone,
    byId: 'aleksey',
    firstStepId: 'core-p1-l1-s1',
  });
};

const gone = leave(world, 'erlan-core', now);
const asked = askBack(gone, 'erlan-core', 'aleksey', now);

/** Записан в поток, который ещё не начался. */
const enrolled: StudentRecord = {
  ...recordIn(world, 'timur-core'),
  id: 'daniyar-stream-syntax-winter',
  personId: 'daniyar',
  streamId: 'stream-syntax-winter',
  status: 'enrolled',
  standing: null,
  lastStudiedAt: null,
  currentStepId: 'syntax-p1-l1-s1',
  sessions: [],
};

test('ушёл: запись «покинул учёбу», пройденное на месте', () => {
  const before = recordIn(world, 'erlan-core');
  const after = recordIn(gone, 'erlan-core');
  expect(after).toMatchObject({
    status: 'abandoned',
    standing: null,
    idle: null,
    left: { cause: 'voluntary', reason: null },
    currentStepId: before.currentStepId,
  });
  expect(after.sessions).toEqual(before.sessions);
  expect(signText(signOf(after), now, zone)).toBe('Запись «покинул учёбу» 16 декабря');
  expect(recordIn(gone, 'timur-core')).toBe(recordIn(world, 'timur-core'));
});

test('ушёл: у ментора — среди ушедших, обе задачи о простое и напоминание сняты', () => {
  expect(taskKinds(world, 'erlan-core')).toEqual(['student-idle', 'study-stalled']);
  expect(taskKinds(gone, 'erlan-core')).toEqual([]);
  expect(gone.reminders).toEqual({});
  const groups = streamGroups('stream-core-autumn', gone);
  expect(groups.silent).toEqual([]);
  expect(groups.left.map(({ personId }) => personId)).toContain('erlan');
});

test('ушёл посреди занятия: оно закрыто этим моментом', () => {
  const after = recordIn(leave(world, 'ilyas-core', now), 'ilyas-core');
  expect(after.sessions.at(-1)?.closed).toEqual({ by: 'self', at: new Date(now).toISOString() });
});

test('занятие, закрытое по таймеру, после ухода уже не вернуть', () => {
  const aruzhan = recordIn(world, 'aruzhan-core');
  expect(studyOf(aruzhan, now).kind).toBe('returnable');
  const after = recordIn(leave(world, 'aruzhan-core', now), 'aruzhan-core');
  expect(after.sessions.at(-1)?.closed).toMatchObject({ by: 'timer' });
  expect(studyOf(after, now).kind).not.toBe('returnable');
});

test('ушёл с паузы: она кончилась уходом', () => {
  const after = recordIn(leave(world, 'marina-core', now), 'marina-core');
  expect(after.pauses.at(-1)?.ended).toMatchObject({ by: 'left' });
});

test('уйти может тот, кто учится или записан', () => {
  expect(() => leave(world, 'damir-core', now)).toThrow();
  expect(() => leave(world, 'aidar-syntax', now)).toThrow();
  const winter = { ...world, records: [...world.records, enrolled] };
  expect(recordIn(leave(winter, enrolled.id, now), enrolled.id).status).toBe('abandoned');
});

test('как вернуться — зависит от потока', () => {
  expect(back(gone, 'erlan-core')).toEqual({ kind: 'can-ask' });
  expect(back(gone, 'erlan-core', 'enrolling')).toEqual({ kind: 'enroll-again' });
  expect(back(gone, 'erlan-core', 'finished')).toEqual({ kind: 'closed' });
  expect(back(world, 'damir-core')).toEqual({
    kind: 'asked',
    at: Date.parse('2026-12-15T11:05:00+05:00'),
  });
});

test('попросился: у ментора задача без слов, человек ждёт', () => {
  expect(taskKinds(asked, 'erlan-core')).toEqual(['return-request']);
  expect(asked.tasks.at(-1)).toMatchObject({ assigneeId: 'aleksey', message: null });
  expect(back(asked, 'erlan-core')).toEqual({ kind: 'asked', at: now });
  expect(
    streamGroups('stream-core-autumn', asked).waiting.map(({ personId }) => personId),
  ).toContain('erlan');
});

test('дважды не просятся, и просится только ушедший', () => {
  expect(() => askBack(asked, 'erlan-core', 'aleksey', now)).toThrow();
  expect(() => askBack(world, 'erlan-core', 'aleksey', now)).toThrow();
});

test('принят: учится с того же шага, занятий простоя нет', () => {
  const next = answer(asked, { kind: 'accept' });
  expect(recordIn(next, 'erlan-core')).toMatchObject({
    status: 'active',
    left: null,
    currentStepId: 'core-p4-l6-s1',
  });
  expect(taskKinds(next, 'erlan-core')).toEqual([]);
});

test('отказ: причина у человека, проситься можно снова — тогда она снята', () => {
  const refused = answer(asked, { kind: 'decline', reason: ' Поток кончается ' });
  expect(back(refused, 'erlan-core')).toEqual({
    kind: 'refused',
    at: now,
    reason: 'Поток кончается',
  });
  const again = askBack(refused, 'erlan-core', 'aleksey', now);
  expect(back(again, 'erlan-core').kind).toBe('asked');
  expect(again.refusals).toEqual({});
});

test('отзывы: неделю после ухода', () => {
  expect(reviewsUntil(recordIn(gone, 'erlan-core'), now, zone)).toBe('2026-12-23');
  expect(reviewsUntil(recordIn(world, 'damir-core'), now, zone)).toBeNull();
  expect(reviewsUntil(recordIn(world, 'erlan-core'), now, zone)).toBeNull();
});

test('группа в Telegram — тем, кто учится, закончил модуль или ведёт поток', () => {
  const inGroup = (from: World, personId: string) =>
    inStudentGroup(personId, from.records, mockData.streams);
  expect(inGroup(world, 'erlan')).toBe(true);
  expect(inGroup(gone, 'erlan')).toBe(false);
  // Модуль «Синтаксис» пройден летом.
  expect(inGroup(leave(world, 'aidar-core', now), 'aidar')).toBe(true);
  expect(inGroup(world, 'aleksey')).toBe(true);
});
