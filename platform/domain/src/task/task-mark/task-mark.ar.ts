import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { WaitingTask } from '../waiting-task';
import { TaskMarkEvents } from './task-mark.events';
import { TaskMarkState } from './task-mark.state';
import type { CreateTaskMark, RemindersDue } from './task-mark.types';

export const TaskMarkArDef = AggregateDef.define({
  name: 'task-mark',
  label: 'Отметка о задаче',
  description:
    'Что школа уже сказала человеку о его задаче в polis: сообщили о новой, напомнили, сказали, что срок вышел. Одна запись на задачу и человека; сама задача — в polis.',
  state: TaskMarkState,
  events: TaskMarkEvents,
  errors: {},
});

/**
 * Отметка: держит правило «сказано один раз». Событие уходит одной записью с
 * отметкой, поэтому повтор вести polis и прогона сводки второго сообщения не
 * даёт. Закрылась задача — отметка остаётся: по ней считают паузу между
 * сводками, а у открытой заново другой `taskId`.
 *
 * @see ./task-mark.ar.test.ts
 */
export class TaskMarkAr extends Aggregate<typeof TaskMarkArDef> {
  private constructor(state: TaskMarkState) {
    super(TaskMarkArDef, state);
  }

  /** Отметка, по которой ещё ничего не сказано. */
  static create(
    { uuid, task, personId }: CreateTaskMark,
    at: Timestamp,
  ): Result<TaskMarkAr, never> {
    const { taskId, kind, key } = task;
    return ok(
      new TaskMarkAr({
        ...TaskMarkAr.newState(uuid, at),
        taskId,
        personId,
        kind,
        key,
      }),
    );
  }

  /** Восстановление из хранилища — запись разобрана `TaskMarkArDef.state`. */
  static restore(snapshot: TaskMarkState): TaskMarkAr {
    return new TaskMarkAr(snapshot);
  }

  // ── Вопросы ──

  isAbout(task: WaitingTask): boolean {
    return this.state.taskId === task.taskId;
  }

  isOf(personId: string): boolean {
    return this.state.personId === personId;
  }

  /** Когда последний раз напомнили; не напоминали — `undefined`. */
  remindedAt(): Timestamp | undefined {
    return this.state.remindedAt;
  }

  /** Напоминали ли строго позже `at`; не напоминали — нет. */
  isRemindedAfter(at: Timestamp): boolean {
    const { remindedAt } = this.state;
    return remindedAt !== undefined && remindedAt > at;
  }

  /** Сказали ли о задаче строго позже `at`; не говорили — нет. */
  isToldAfter(at: Timestamp): boolean {
    const { toldAt } = this.state;
    return toldAt !== undefined && toldAt > at;
  }

  // ── Запись ──

  /** Сказать о новой задаче. Уже сказали или напомнили — `unchanged`. */
  tell(task: WaitingTask, at: Timestamp): Result<'told' | 'unchanged', never> {
    const { toldAt, remindedAt } = this.state;
    if (toldAt !== undefined || remindedAt !== undefined) {
      return ok('unchanged');
    }
    return this.change(at, (draft, emit) => {
      draft.toldAt = at;
      emit(TaskMarkEvents.opened.make(this.envelope(task)));
      return ok('told');
    });
  }

  /** Напомнить о задаче; `first` — о ней раньше не напоминали никому. */
  remind(
    task: WaitingTask,
    at: Timestamp,
    first: boolean,
  ): Result<void, never> {
    return this.change(at, (draft, emit) => {
      draft.remindedAt = at;
      emit(TaskMarkEvents.reminded.make({ ...this.envelope(task), first }));
      return ok();
    });
  }

  /**
   * Сводка человеку. Агрегата человека у модуля нет, а события публикуют только
   * агрегаты: сводку несёт отметка первой её задачи (`TaskReminders`).
   */
  announceReminders(due: RemindersDue, at: Timestamp): Result<void, never> {
    return this.change(at, (_, emit) => {
      emit(
        TaskMarkEvents.remindersDue.make({
          executorId: this.state.personId,
          tasks: [...due.tasks],
          total: due.total,
        }),
      );
      return ok();
    });
  }

  /** Срок вышел, задача закрыта. Уже сказали — `unchanged`. */
  expire(
    task: WaitingTask,
    at: Timestamp,
  ): Result<'expired' | 'unchanged', never> {
    if (this.state.expiredAt !== undefined) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.expiredAt = at;
      emit(TaskMarkEvents.expired.make(this.envelope(task)));
      return ok('expired');
    });
  }

  private envelope(task: WaitingTask) {
    const { kind, key, refs } = task.view();
    return { kind, key, refs, executorId: this.state.personId };
  }
}
