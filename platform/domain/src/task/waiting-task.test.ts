import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { WaitingTask } from './waiting-task';
import type { PolisTask } from './waiting-task.types';

// Задача, как её отдаёт polis, глазами школы: свои виды, срок, порядок и «пора
// ли напомнить». Незнакомый вид и поручение человека пропускаются без отказа.

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const SECOND = 1000;
const NOW = Date.UTC(2026, 11, 19, 4);
const KIND = 'stream.groupJoinRequest';
const KINDS = [KIND, 'stream.outcomeDue'];
const ME = testUuid(50);
const OTHER = testUuid(51);

const row = (more: Partial<PolisTask['app']> = {}, id = 1): PolisTask => ({
  taskId: testUuid(id),
  app: {
    name: 'open-school',
    kind: KIND,
    key: 'case-1',
    refs: { participantId: 'case-1' },
    since: NOW - 10 * DAY,
    ...more,
  },
  people: [{ person: { personId: ME } }, { person: { personId: OTHER } }],
});

const task = (more: Partial<PolisTask['app']> = {}, id = 1) => {
  const [found] = WaitingTask.own([row(more, id)], KINDS);
  if (!found) throw new Error('Задача отсеяна');
  return found;
};

describe('WaitingTask.own', () => {
  it('свои виды остаются; урок, чужой вид и поручение человека — пропущены', () => {
    const rows = [
      row(),
      row({ kind: 'study.lesson' }, 2),
      row({ kind: 'Чужое дело' }, 3),
      { taskId: testUuid(4) },
    ];

    expect(WaitingTask.own(rows, KINDS).map((t) => t.taskId)).toEqual([
      testUuid(1),
    ]);
  });

  it('кого зовут — люди задачи без отказавшихся; список людей не пришёл — пусто', () => {
    const refused = {
      ...row(),
      people: [
        { person: { personId: ME } },
        { person: { personId: OTHER }, declinedAt: NOW },
      ],
    };
    const { people: _, ...summary } = row();

    expect(
      WaitingTask.own([refused, summary], KINDS).map((t) => t.personIds),
    ).toEqual([[ME], []]);
  });
});

describe('WaitingTask.view', () => {
  it('конверт для «На мне»: открыта с того мига, с какого ждёт у школы', () => {
    expect(task().view()).toEqual({
      taskId: testUuid(1),
      kind: KIND,
      key: 'case-1',
      refs: { participantId: 'case-1' },
      openedAt: NOW - 10 * DAY,
    });
  });
});

describe('WaitingTask.isExpired', () => {
  it.each([
    ['срока нет', undefined, false],
    ['срок через час', NOW + HOUR, false],
    ['срок — ровно сейчас (граница включительно)', NOW, true],
    ['срок час назад', NOW - HOUR, true],
  ])('%s', (_, expiresAt, expired) => {
    expect(task({ expiresAt }).isExpired(NOW)).toBe(expired);
  });
});

describe('WaitingTask.oldestFirst', () => {
  it('давние первыми, при равном миге — по id задачи', () => {
    const late = task({ since: NOW }, 1);
    const earlyB = task({}, 3);
    const earlyA = task({}, 2);

    expect(WaitingTask.oldestFirst([late, earlyB, earlyA])).toEqual([
      earlyA,
      earlyB,
      late,
    ]);
  });
});

describe('WaitingTask.reminderDue', () => {
  it.each([
    ['ждёт 2 сут 22 ч', { since: NOW - 3 * DAY + 2 * HOUR }, undefined, 'none'],
    [
      'ждёт 3 сут без часа (край запаса)',
      { since: NOW - 3 * DAY + HOUR },
      undefined,
      'regular',
    ],
    ['ждёт 3 сут', { since: NOW - 3 * DAY }, undefined, 'regular'],
    [
      'ждёт 128 сут, не напоминали',
      { since: NOW - 128 * DAY },
      undefined,
      'regular',
    ],
    ['напоминали 6 сут назад', {}, NOW - 6 * DAY, 'none'],
    [
      'напоминали 7 сут без секунды назад',
      {},
      NOW - 7 * DAY + SECOND,
      'regular',
    ],
    ['до конца 3 сут', { expiresAt: NOW + 3 * DAY }, undefined, 'none'],
    [
      'до конца 2 сут 1 ч: дни — вверх, это 3',
      { expiresAt: NOW + 2 * DAY + HOUR },
      undefined,
      'none',
    ],
    ['до конца 2 сут', { expiresAt: NOW + 2 * DAY }, undefined, 'deadline'],
    ['до конца час', { expiresAt: NOW + HOUR }, undefined, 'deadline'],
    [
      'до конца 2 сут, уже напоминали',
      { expiresAt: NOW + 2 * DAY },
      NOW - 8 * DAY,
      'none',
    ],
    ['срок вышел', { expiresAt: NOW }, undefined, 'none'],
  ] as const)('%s — %s', (_, app, remindedAt, due) => {
    expect(task(app).reminderDue(NOW, remindedAt)).toBe(due);
  });
});
