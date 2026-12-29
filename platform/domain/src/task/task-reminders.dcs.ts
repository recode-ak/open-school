import { ok, type Result, type Timestamp } from 'dmg-core';
import { TaskMarkAr } from './task-mark/task-mark.ar';
import {
  DAY_MS,
  REMIND_PAUSE_DAYS,
  REMIND_SLACK_MS,
} from './task-mark/task-mark.types';
import { WaitingTask } from './waiting-task';

/**
 * Утренняя сводка одному человеку (DOM-06): о каких его задачах напомнить сейчас,
 * и отметка об этом. Берутся задачи, которым «пора» (`WaitingTask.reminderDue`),
 * кроме видов со своей цепочкой касаний (`selfTouchedKinds` объявляют владельцы).
 *
 * Пауза: о любой его задаче, и закрытой, напоминали меньше `REMIND_PAUSE_DAYS`
 * суток назад — сводки нет, если ни у одной не подходит срок. О задаче сказали
 * уже после `at` — сегодня о ней молчим.
 *
 * Сводку (`remindersDue`) несёт отметка давней задачи, и вызывающий пишет её
 * первой: не записалась — нет ни отметок, ни событий остальных.
 *
 * @see ./task-reminders.dcs.test.ts
 */
export class TaskReminders {
  constructor(
    private readonly personId: string,
    /** Все открытые задачи человека. */
    private readonly tasks: readonly WaitingTask[],
    /** Отметки человека и отметки остальных об этих же задачах. */
    private readonly marks: readonly TaskMarkAr[],
    private readonly selfTouchedKinds: readonly string[],
  ) {}

  /** Отметки сводки, давние первыми; напоминать нечего — пусто. */
  apply(
    at: Timestamp,
    newId: () => string,
  ): Result<readonly TaskMarkAr[], never> {
    const due = WaitingTask.oldestFirst(
      this.tasks.filter((task) => this.dueOf(task, at) !== 'none'),
    );
    if (due.length === 0) return ok([]);
    const isUrgent = due.some((task) => this.dueOf(task, at) === 'deadline');
    if (this.isPaused(at) && !isUrgent) return ok([]);
    const summary = {
      tasks: due.map((task) => task.view()),
      total: this.tasks.filter((task) => !task.isExpired(at)).length,
    };
    const reminded: TaskMarkAr[] = [];
    for (const task of due) {
      const mark = this.markOf(task, at, newId);
      if (!mark.ok) return mark;
      const res = mark.value.remind(task, at, this.isFirst(task));
      if (!res.ok) return res;
      if (reminded.length === 0) {
        const announced = mark.value.announceReminders(summary, at);
        if (!announced.ok) return announced;
      }
      reminded.push(mark.value);
    }
    return ok(reminded);
  }

  private dueOf(task: WaitingTask, at: Timestamp) {
    const mark = this.mine(task);
    if (this.selfTouchedKinds.includes(task.kind) || mark?.isToldAfter(at)) {
      return 'none';
    }
    return task.reminderDue(at, mark?.remindedAt());
  }

  private isPaused(at: Timestamp): boolean {
    const since = at - (REMIND_PAUSE_DAYS * DAY_MS - REMIND_SLACK_MS);
    return this.marks.some(
      (mark) => mark.isOf(this.personId) && mark.isRemindedAfter(since),
    );
  }

  /**
   * О задаче ещё не напоминали никому. Сменился ментор или прибавился
   * организатор — задача в polis та же; просьба после отказа — уже новая.
   */
  private isFirst(task: WaitingTask): boolean {
    return !this.marks.some(
      (mark) => mark.isAbout(task) && mark.remindedAt() !== undefined,
    );
  }

  private mine(task: WaitingTask): TaskMarkAr | undefined {
    return this.marks.find(
      (mark) => mark.isAbout(task) && mark.isOf(this.personId),
    );
  }

  /** Открыта тихо или весть не дошла — отметки ещё нет. */
  private markOf(
    task: WaitingTask,
    at: Timestamp,
    newId: () => string,
  ): Result<TaskMarkAr, never> {
    const known = this.mine(task);
    if (known) return ok(known);
    return TaskMarkAr.create(
      { uuid: newId(), task, personId: this.personId },
      at,
    );
  }
}
