import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { TaskMarkAr } from './task-mark/task-mark.ar';
import type { TaskMarkState } from './task-mark/task-mark.state';
import { TaskReminders } from './task-reminders.dcs';
import { WaitingTask } from './waiting-task';

// Сводка человеку: какие его задачи назвать сейчас («пора» — `WaitingTask`, его
// ветки — там), пауза, виды со своей цепочкой касаний, кто несёт сводку и
// «первое напоминание». Вход — его задачи из polis и отметки школы: свои и
// чужие о тех же задачах.

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const NINE = Date.UTC(2026, 11, 19, 4);
const NOW = NINE + 2 * HOUR;
const ME = testUuid(50);
const OTHER = testUuid(51);
const REQUEST = 'stream.groupJoinRequest';
const REVIEW = 'peer-review.mentorReview';
const STALLED = 'stream.studyStalled';

let n = 0;
const task = (
  more: { since?: number; expiresAt?: number; kind?: string } = {},
) => {
  n += 1;
  const [made] = WaitingTask.own(
    [
      {
        taskId: testUuid(n),
        app: {
          name: 'open-school',
          kind: more.kind ?? REQUEST,
          key: `case-${n}`,
          refs: {},
          since: more.since ?? NINE - 4 * DAY,
          expiresAt: more.expiresAt,
        },
      },
    ],
    [REQUEST, REVIEW, STALLED],
  );
  return made as WaitingTask;
};

const mark = (about: WaitingTask, more: Partial<TaskMarkState> = {}) =>
  TaskMarkAr.restore({
    ...expectOk(
      TaskMarkAr.create(
        { uuid: crypto.randomUUID(), task: about, personId: ME },
        NINE - 30 * DAY,
      ),
    ).snapshot(),
    ...more,
  });

const remind = (tasks: WaitingTask[], marks: TaskMarkAr[] = []) =>
  expectOk(
    new TaskReminders(ME, tasks, marks, [STALLED]).apply(NINE, () =>
      crypto.randomUUID(),
    ),
  );

const eventsOf = (marks: readonly TaskMarkAr[]) =>
  marks.flatMap((m) => m.pullEvents().map((e) => [e.name, e.payload] as const));
const summaryOf = (marks: readonly TaskMarkAr[]) =>
  eventsOf(marks).find(([name]) => name === 'task.task-mark.remindersDue')?.[1];
const firstOf = (marks: readonly TaskMarkAr[]) =>
  eventsOf(marks)
    .filter(([name]) => name === 'task.task-mark.reminded')
    .map(([, payload]) => (payload as { first: boolean }).first);

describe('TaskReminders', () => {
  it('две задачи «пора» — одна сводка с обеими по давности; её несёт отметка давней, она пишется первой; отметки поставлены на миг 9:00', () => {
    const younger = task({ since: NINE - 3 * DAY });
    const older = task({ since: NINE - 5 * DAY });
    const fresh = task({ since: NINE - DAY });

    const marks = remind([younger, fresh, older]);

    expect(marks.map((m) => m.snapshot().taskId)).toEqual([
      older.taskId,
      younger.taskId,
    ]);
    expect(marks.map((m) => m.remindedAt())).toEqual([NINE, NINE]);
    expect(eventsOf(marks).map(([name]) => name)).toEqual([
      'task.task-mark.reminded',
      'task.task-mark.remindersDue',
      'task.task-mark.reminded',
    ]);
  });

  it('в сводке — её задачи и сколько всего ждёт: и своя цепочка касаний, но не вышедшие по сроку', () => {
    const due = task();
    const stalled = task({ kind: STALLED, since: NINE - 20 * DAY });
    const expired = task({ kind: REVIEW, expiresAt: NINE - 1 });

    expect(summaryOf(remind([stalled, due, expired]))).toEqual({
      executorId: ME,
      tasks: [due.view()],
      total: 2,
    });
  });

  it('отметка о задаче уже есть — пишется в неё, второй нет', () => {
    const due = task();
    const known = mark(due, { toldAt: NINE - 4 * DAY });

    expect(remind([due], [known])).toEqual([known]);
  });

  it('повторный прогон того же дня — ничего', () => {
    const due = task();
    const marks = remind([due]);

    expect(remind([due], [...marks])).toEqual([]);
  });

  it('напоминали 2 сут назад по уже закрытой задаче — пауза', () => {
    const closed = mark(task(), { remindedAt: NINE - 2 * DAY });

    expect(remind([task()], [closed])).toEqual([]);
  });

  it('напоминали 3 сут без часа назад (край запаса) — паузы нет', () => {
    const closed = mark(task(), { remindedAt: NINE - 3 * DAY + HOUR });

    expect(remind([task()], [closed])).toHaveLength(1);
  });

  it('пауза, но у одной задачи подходит срок — в сводку все, кому пора', () => {
    const due = task();
    const review = task({ kind: REVIEW, expiresAt: NINE + 2 * DAY });
    const closed = mark(task(), { remindedAt: NINE - DAY });

    expect(remind([due, review], [closed])).toHaveLength(2);
  });

  it('о задаче сказали сегодня после девяти, а ждёт она давно — сводка завтра', () => {
    const late = task();
    const told = mark(late, { toldAt: NOW });

    expect(remind([late], [told])).toEqual([]);
  });
});

describe('TaskReminders — первое напоминание о задаче', () => {
  it('ещё никому не напоминали — first', () => {
    expect(firstOf(remind([task()]))).toEqual([true]);
  });

  it('о той же задаче напоминали другому: второму организатору или прежнему ментору — не first', () => {
    const due = task();
    const theirs = mark(due, { personId: OTHER, remindedAt: NINE - 9 * DAY });

    expect(firstOf(remind([due], [theirs]))).toEqual([false]);
  });

  it('чужое напоминание паузы мне не даёт', () => {
    const due = task();
    const theirs = mark(due, { personId: OTHER, remindedAt: NINE - DAY });

    expect(remind([due], [theirs])).toHaveLength(1);
  });
});
