import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { WaitingTask } from '../waiting-task';
import { TaskMarkAr } from './task-mark.ar';

// Отметка о задаче polis: что человеку о ней уже сказано. Каждое событие
// порождает запись отметки, поэтому повтор вести и прогона второго не даёт.

const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = T0 + 60 * 60 * 1000;
const ME = testUuid(50);
const KIND = 'peer-review.mentorReview';

const [task] = WaitingTask.own(
  [
    {
      taskId: testUuid(1),
      app: {
        name: 'open-school',
        kind: KIND,
        key: 'window-1',
        refs: { campaignId: 'window-1' },
        since: T0,
      },
    },
  ],
  [KIND],
) as [WaitingTask];

const envelope = {
  kind: KIND,
  key: 'window-1',
  refs: { campaignId: 'window-1' },
  executorId: ME,
};

const blank = () =>
  expectOk(TaskMarkAr.create({ uuid: testUuid(9), task, personId: ME }, T0));

describe('TaskMarkAr.create', () => {
  it('отметка о задаче и человеке: ещё ничего не сказано, событий нет', () => {
    const mark = blank();

    expect(mark.snapshot()).toMatchObject({
      taskId: testUuid(1),
      personId: ME,
      kind: KIND,
      key: 'window-1',
    });
    expect(mark.remindedAt()).toBeUndefined();
    expect(mark.pullEvents()).toEqual([]);
  });
});

describe('TaskMarkAr.tell', () => {
  it('сказать о новой задаче — событие opened; второй раз — ничего', () => {
    const mark = blank();

    expect(expectOk(mark.tell(task, T1))).toBe('told');
    expect(mark.pullEvents()).toEqual([
      { name: 'task.task-mark.opened', payload: envelope },
    ]);
    const before = mark.snapshot();

    expect(expectOk(mark.tell(task, T1 + 1))).toBe('unchanged');
    expect(mark.snapshot()).toEqual(before);
    expect(mark.pullEvents()).toEqual([]);
  });

  it('о задаче уже напомнили — «новой» её не называют', () => {
    const mark = blank();
    expectOk(mark.remind(task, T1, true));
    mark.pullEvents();

    expect(expectOk(mark.tell(task, T1 + 1))).toBe('unchanged');
    expect(mark.pullEvents()).toEqual([]);
  });
});

describe('TaskMarkAr.remind', () => {
  it.each([true, false])('отметка и событие reminded, first = %p', (first) => {
    const mark = blank();

    expectOk(mark.remind(task, T1, first));

    expect(mark.remindedAt()).toBe(T1);
    expect(mark.pullEvents()).toEqual([
      { name: 'task.task-mark.reminded', payload: { ...envelope, first } },
    ]);
  });

  it('сводка человеку — событие remindersDue: задачи и сколько всего', () => {
    const mark = blank();

    expectOk(mark.announceReminders({ tasks: [task.view()], total: 4 }, T1));

    expect(mark.pullEvents()).toEqual([
      {
        name: 'task.task-mark.remindersDue',
        payload: { executorId: ME, tasks: [task.view()], total: 4 },
      },
    ]);
  });
});

describe('TaskMarkAr.expire', () => {
  it('срок вышел — событие expired один раз', () => {
    const mark = blank();

    expect(expectOk(mark.expire(task, T1))).toBe('expired');
    expect(mark.pullEvents()).toEqual([
      { name: 'task.task-mark.expired', payload: envelope },
    ]);

    expect(expectOk(mark.expire(task, T1 + 1))).toBe('unchanged');
    expect(mark.pullEvents()).toEqual([]);
  });
});

describe('TaskMarkAr — вопросы', () => {
  it('isRemindedAfter: строго позже мига; не напоминали — нет', () => {
    const mark = blank();
    expect(mark.isRemindedAfter(0)).toBe(false);
    expectOk(mark.remind(task, T1, true));

    expect(mark.isRemindedAfter(T1 - 1)).toBe(true);
    expect(mark.isRemindedAfter(T1)).toBe(false);
  });

  it('isToldAfter: о задаче сказали после мига', () => {
    const mark = blank();
    expect(mark.isToldAfter(0)).toBe(false);
    expectOk(mark.tell(task, T1));

    expect(mark.isToldAfter(T1 - 1)).toBe(true);
    expect(mark.isToldAfter(T1)).toBe(false);
  });
});
