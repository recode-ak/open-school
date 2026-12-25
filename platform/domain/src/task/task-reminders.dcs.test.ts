import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { TaskAr } from './task/task.ar';
import type { TaskState } from './task/task.state';
import { TaskReminders } from './task-reminders.dcs';

// Сводка исполнителю: какие его задачи напомнить сейчас (правило «пора» —
// `TaskAr.reminderDue`, его ветки — в тесте Ar), пауза исполнителя, виды со
// своей цепочкой касаний, носитель сводки и «первое напоминание» по эпизоду
// задачи. Вход — все задачи исполнителя (и закрытые) и все задачи тех же поводов.

const DAY = 24 * 60 * 60 * 1000;
const SECOND = 1000;
const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 19, 4);
const ME = testUuid(50);
const OTHER = testUuid(51);
const REQUEST = 'stream.groupJoinRequest';
const OUTCOME = 'stream.outcomeDue';
const STALLED = 'stream.studyStalled';
const SELF_TOUCHED = [STALLED];

let n = 0;
/** Задача из хранилища: исполнитель `ME`, открыта 4 сут назад, не напоминали. */
const task = (more: Partial<TaskState> = {}) => {
  const uuid = testUuid(++n);
  return TaskAr.restore({
    uuid,
    kind: REQUEST,
    key: `case-${uuid}`,
    refs: { caseId: uuid },
    executorId: ME,
    status: 'open',
    createdAt: NOW - 4 * DAY,
    updatedAt: NOW - 4 * DAY,
    version: 0,
    ...more,
  });
};

const remind = (mine: TaskAr[], sameCases: TaskAr[] = []) =>
  expectOk(new TaskReminders(mine, sameCases, SELF_TOUCHED).apply(NOW));

/** События задач: имя и payload, по порядку задач. */
const eventsOf = (tasks: readonly TaskAr[]) =>
  tasks.flatMap((t) => t.pullEvents().map((e) => [e.name, e.payload]));

/** Payload событий `reminded` задач. */
const remindedOf = (tasks: readonly TaskAr[]) =>
  eventsOf(tasks)
    .filter(([name]) => name === 'task.task.reminded')
    .map(([, payload]) => payload);

describe('TaskReminders', () => {
  it('две задачи «пора» — одна сводка с обеими по давности, отметка у обеих; сводку несёт первая (давняя) — её запись идёт первой', () => {
    const younger = task({ createdAt: NOW - 3 * DAY });
    const older = task({ kind: OUTCOME, createdAt: NOW - 5 * DAY });
    const fresh = task({ createdAt: NOW - DAY });

    const reminded = remind([younger, fresh, older]);

    expect(reminded).toEqual([older, younger]);
    expect(reminded.map((t) => t.snapshot().remindedAt)).toEqual([NOW, NOW]);
    expect(fresh.snapshot().remindedAt).toBeUndefined();
    expect(eventsOf(reminded)).toEqual([
      ['task.task.reminded', expect.objectContaining({ key: older.key })],
      [
        'task.task.remindersDue',
        {
          executorId: ME,
          tasks: [older.view(), younger.view()],
          total: 3,
        },
      ],
      ['task.task.reminded', expect.objectContaining({ key: younger.key })],
    ]);
  });

  it('напоминали 2 сут назад по уже закрытой задаче — пауза, ничего', () => {
    const due = task();
    const closed = task({
      status: 'closed',
      outcome: 'done',
      closedAt: NOW - DAY,
      remindedAt: NOW - 2 * DAY,
    });

    expect(remind([due, closed])).toEqual([]);
    expect(due.snapshot().remindedAt).toBeUndefined();
  });

  it('напоминали 3 сут без секунды назад — прогон чуть раньше, паузы нет (запас)', () => {
    const due = task();
    const earlier = task({
      remindedAt: NOW - 3 * DAY + SECOND,
      createdAt: NOW - 30 * DAY,
    });

    expect(remind([due, earlier])).toEqual([due]);
  });

  it('напоминали ровно 3 сут без часа назад (край запаса) — паузы нет', () => {
    const due = task();
    const earlier = task({
      remindedAt: NOW - 3 * DAY + HOUR,
      createdAt: NOW - 30 * DAY,
    });

    expect(remind([due, earlier])).toEqual([due]);
  });

  it('пауза, но одна задача со сроком (deadline) — в сводку все кандидаты', () => {
    const due = task();
    const review = task({ kind: OUTCOME, expiresAt: NOW + 2 * DAY });
    const recent = task({ remindedAt: NOW - DAY, createdAt: NOW - 30 * DAY });

    expect(remind([due, review, recent])).toEqual([due, review]);
  });

  it('вид со своей цепочкой касаний — не кандидат, но в «всего» считается', () => {
    const stalled = task({ kind: STALLED, createdAt: NOW - 20 * DAY });
    const due = task();

    const reminded = remind([stalled, due]);

    expect(reminded).toEqual([due]);
    expect(stalled.snapshot().remindedAt).toBeUndefined();
    expect(eventsOf(reminded)).toContainEqual([
      'task.task.remindersDue',
      { executorId: ME, tasks: [due.view()], total: 2 },
    ]);
  });

  it('истёкшая задача в «всего» не считается', () => {
    const due = task();
    const expired = task({ kind: OUTCOME, expiresAt: NOW - 1 });

    expect(eventsOf(remind([due, expired]))).toContainEqual([
      'task.task.remindersDue',
      { executorId: ME, tasks: [due.view()], total: 1 },
    ]);
  });

  it('кандидатов нет — ничего, событий нет', () => {
    const fresh = task({ createdAt: NOW - DAY });

    expect(remind([fresh])).toEqual([]);
    expect(fresh.pullEvents()).toEqual([]);
  });
});

describe('TaskReminders — первое напоминание по эпизоду задачи', () => {
  it('задача, которой ещё не напоминали ни у кого, — first', () => {
    expect(remindedOf(remind([task()]))).toEqual([
      expect.objectContaining({ first: true }),
    ]);
  });

  it('смена исполнителя: прежняя задача снята, когда задача уже ждала, ей напоминали — у новой first нет', () => {
    const due = task();
    const previous = task({
      key: due.key,
      executorId: OTHER,
      status: 'closed',
      outcome: 'cancelled',
      closedAt: NOW - 2 * DAY,
      remindedAt: NOW - 9 * DAY,
    });

    expect(remindedOf(remind([due], [previous]))).toEqual([
      expect.objectContaining({ first: false }),
    ]);
  });

  it('смена исполнителя в один момент: прежняя снята, когда открыта новая, ей напоминали — у новой first нет', () => {
    const due = task();
    const previous = task({
      key: due.key,
      executorId: OTHER,
      status: 'closed',
      outcome: 'cancelled',
      createdAt: NOW - 20 * DAY,
      closedAt: NOW - 4 * DAY,
      remindedAt: NOW - 9 * DAY,
    });

    expect(remindedOf(remind([due], [previous]))).toEqual([
      expect.objectContaining({ first: false }),
    ]);
  });

  it('повторная просьба после отказа: прежняя задача того же ключа закрыта до новой, о ней напоминали — first', () => {
    const due = task();
    const refused = task({
      key: due.key,
      status: 'closed',
      outcome: 'done',
      createdAt: NOW - 20 * DAY,
      closedAt: NOW - 10 * DAY,
      remindedAt: NOW - 12 * DAY,
    });

    expect(remindedOf(remind([due, refused], [due, refused]))).toEqual([
      expect.objectContaining({ first: true }),
    ]);
  });

  it('два организатора на одной заявке — каждому своя сводка, first у задачи один раз', () => {
    const mine = task();
    const theirs = task({ key: mine.key, executorId: OTHER });

    const first = remind([mine], [mine, theirs]);
    const second = remind([theirs], [mine, theirs]);

    expect(remindedOf([...first, ...second])).toEqual([
      expect.objectContaining({ executorId: ME, first: true }),
      expect.objectContaining({ executorId: OTHER, first: false }),
    ]);
  });
});
