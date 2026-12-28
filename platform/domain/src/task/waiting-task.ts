import type { Timestamp } from 'dmg-core';
import type { TaskView } from './task-mark/task-mark.state';
import {
  DAY_MS,
  REMIND_DEADLINE_DAYS,
  REMIND_FIRST_AFTER_DAYS,
  REMIND_REPEAT_AFTER_DAYS,
  REMIND_SLACK_MS,
  type ReminderDue,
} from './task-mark/task-mark.types';
import type { PolisAppTask, PolisTask } from './waiting-task.types';

/**
 * Задача школы, которая сейчас лежит в polis. Своей копии у школы нет: каждый
 * раз её читают заново, а здесь — только правила над прочитанным.
 *
 * @see ./waiting-task.test.ts
 */
export class WaitingTask {
  private constructor(
    readonly taskId: string,
    private readonly app: PolisAppTask,
    /** Кого зовёт задача; `listPersonTasks` людей не отдаёт — тогда пусто. */
    readonly personIds: readonly string[],
  ) {}

  /**
   * Свои задачи из ответа polis: приложение у школы одно на всё, и вместе с
   * делами «На мне» приходят уроки. Незнакомый вид — пропуск, а не отказ.
   */
  static own(
    rows: readonly PolisTask[],
    kinds: readonly string[],
  ): WaitingTask[] {
    return rows.flatMap(({ taskId, app, people = [] }) =>
      app === undefined || !kinds.includes(app.kind)
        ? []
        : [
            new WaitingTask(
              taskId,
              app,
              people
                .filter(({ declinedAt }) => declinedAt === undefined)
                .map(({ person }) => person.personId),
            ),
          ],
    );
  }

  /** По давности; при равном миге — по id: порядок ответа polis не важен. */
  static oldestFirst(tasks: readonly WaitingTask[]): WaitingTask[] {
    return [...tasks].sort(
      (a, b) => a.app.since - b.app.since || (a.taskId < b.taskId ? -1 : 1),
    );
  }

  get kind(): string {
    return this.app.kind;
  }

  get key(): string {
    return this.app.key;
  }

  isFor(kind: string, key: string): boolean {
    return this.kind === kind && this.key === key;
  }

  /** Наступил ли срок (граница включительно); срока нет — не наступит. */
  isExpired(at: Timestamp): boolean {
    const { expiresAt } = this.app;
    return expiresAt !== undefined && at >= expiresAt;
  }

  /**
   * Пора ли напомнить о задаче в `at`; `remindedAt` — прошлое напоминание этому
   * человеку. Со сроком — один раз, когда осталось `REMIND_DEADLINE_DAYS` дней
   * или меньше (дни — вверх). Без срока — через `REMIND_FIRST_AFTER_DAYS` суток
   * ожидания, дальше через `REMIND_REPEAT_AFTER_DAYS`. Паузу между сводками
   * держит `TaskReminders`.
   */
  reminderDue(at: Timestamp, remindedAt?: Timestamp): ReminderDue {
    if (this.isExpired(at)) return 'none';
    const { expiresAt, since } = this.app;
    if (expiresAt !== undefined) {
      const daysLeft = Math.ceil((expiresAt - at) / DAY_MS);
      return remindedAt === undefined && daysLeft <= REMIND_DEADLINE_DAYS
        ? 'deadline'
        : 'none';
    }
    const [from, days] =
      remindedAt === undefined
        ? [since, REMIND_FIRST_AFTER_DAYS]
        : [remindedAt, REMIND_REPEAT_AFTER_DAYS];
    return at - from >= days * DAY_MS - REMIND_SLACK_MS ? 'regular' : 'none';
  }

  /** Конверт для экранов и уведомлений. */
  view(): TaskView {
    const { kind, key, refs, since } = this.app;
    return {
      taskId: this.taskId,
      kind,
      key,
      refs: { ...refs },
      openedAt: since,
    };
  }
}
