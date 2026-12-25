import {
  Aggregate,
  AggregateDef,
  type EventsOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { TaskEvents } from './task.events';
import {
  type TaskOutcome,
  type TaskRefs,
  TaskState,
  type TaskView,
} from './task.state';
import {
  DAY_MS,
  type OpenTask,
  REMIND_DEADLINE_DAYS,
  REMIND_FIRST_AFTER_DAYS,
  REMIND_REPEAT_AFTER_DAYS,
  REMIND_SLACK_MS,
  type ReminderDue,
  type RemindersDue,
} from './task.types';

export const TaskArDef = AggregateDef.define({
  name: 'task',
  label: 'Задача',
  description:
    'Задача, которая ждёт исполнителя: открывается и закрывается командами модуля-владельца, исполнитель видит свои открытые.',
  state: TaskState,
  statuses: {
    open: { label: 'Открыта' },
    closed: { label: 'Закрыта' },
  },
  transitions: {
    // Закрытие закрытой — повтор без изменений, не отказ (Р-3, D-135 ядра).
    close: { from: ['open'], to: 'closed', idempotent: true, rejects: {} },
  },
  events: {
    opened: TaskEvents.opened,
    remindersDue: TaskEvents.remindersDue,
    reminded: TaskEvents.reminded,
    expired: TaskEvents.expired,
  },
  errors: {},
});

type TaskEvent = EventsOf<typeof TaskArDef>;

/**
 * Агрегат задачи: конверт задачи модуля-владельца для одного исполнителя.
 * Ошибок нет — модуль задач только хранит и отдаёт задачи. События — «задача
 * открыта» новой задачи, если открытие не тихое, напоминания утренней
 * сводки (`remind`, `announceReminders`) и «срок вышел» (`expire`). Правило
 * «пора напомнить» — `reminderDue`.
 */
export class TaskAr extends Aggregate<typeof TaskArDef, TaskView> {
  private constructor(state: TaskState, events?: readonly TaskEvent[]) {
    super(TaskArDef, state, events);
  }

  /**
   * Новая открытая задача: момент открытия — `createdAt`. Громко
   * (`announce`) — событие `opened` исполнителю.
   */
  static create(input: OpenTask, at: Timestamp): Result<TaskAr, never> {
    const { kind, key, executorId, expiresAt } = input;
    const refs = { ...input.refs };
    const events = input.announce
      ? [TaskEvents.opened.make({ kind, key, refs: { ...refs }, executorId })]
      : [];
    return ok(
      new TaskAr(
        {
          ...TaskAr.newState(input.uuid, at),
          kind,
          key,
          refs,
          executorId,
          status: 'open',
          ...(expiresAt === undefined ? {} : { expiresAt }),
        },
        events,
      ),
    );
  }

  /** Восстановление из хранилища — запись разобрана `TaskArDef.state`. */
  static restore(snapshot: TaskState): TaskAr {
    return new TaskAr(snapshot);
  }

  // ── Вопросы ──

  get executorId(): string {
    return this.state.executorId;
  }

  /** Ключ задачи у владельца. */
  get key(): string {
    return this.state.key;
  }

  /** Открыта ли задача — единственное определение «открытой» для выборок (D-87). */
  isOpen(): boolean {
    return this.state.status === 'open';
  }

  /** Задача этого вида. */
  isOfKind(kind: string): boolean {
    return this.state.kind === kind;
  }

  /** Эта задача вида `kind` с ключом `key` у владельца. */
  isFor(kind: string, key: string): boolean {
    return this.state.kind === kind && this.state.key === key;
  }

  /** Та же задача у владельца (вид и ключ), у любого исполнителя. */
  isSameCase(other: TaskAr): boolean {
    return this.isFor(other.state.kind, other.state.key);
  }

  /**
   * Закрыта ли в момент открытия `other` или позже: смена исполнителя
   * закрывает прежнюю задачу и открывает новую в один момент.
   */
  isClosedSinceOpened(other: TaskAr): boolean {
    const { closedAt } = this.state;
    return (
      !this.isOpen() &&
      closedAt !== undefined &&
      closedAt >= other.state.createdAt
    );
  }

  /** Напоминали ли исполнителю об этой задаче хоть раз. */
  isReminded(): boolean {
    return this.state.remindedAt !== undefined;
  }

  /** Напоминали ли строго позже момента `at`; не напоминали — нет. */
  isRemindedAfter(at: Timestamp): boolean {
    const { remindedAt } = this.state;
    return remindedAt !== undefined && remindedAt > at;
  }

  /** Наступил ли срок задачи к `at` (граница включительно); срока нет — не наступит. */
  isExpired(at: Timestamp): boolean {
    const { expiresAt } = this.state;
    return expiresAt !== undefined && at >= expiresAt;
  }

  /**
   * Пора ли напомнить исполнителю о задаче в `at`. Закрытая и истёкшая — нет.
   * Задача со сроком — один раз, когда до срока `REMIND_DEADLINE_DAYS` дней
   * или меньше (дни — вверх, как остаток окна отзывов). Задача без срока —
   * через `REMIND_FIRST_AFTER_DAYS` суток от момента задачи, дальше — через
   * `REMIND_REPEAT_AFTER_DAYS` от прошлого напоминания, с запасом
   * `REMIND_SLACK_MS` на время прогона. Пауза исполнителя —
   * не здесь, а в сводке (`TaskReminders`).
   */
  reminderDue(at: Timestamp): ReminderDue {
    if (!this.isOpen() || this.isExpired(at)) return 'none';
    const { expiresAt, remindedAt, createdAt } = this.state;
    if (expiresAt !== undefined) {
      const daysLeft = Math.max(1, Math.ceil((expiresAt - at) / DAY_MS));
      return remindedAt === undefined && daysLeft <= REMIND_DEADLINE_DAYS
        ? 'deadline'
        : 'none';
    }
    const since = remindedAt ?? createdAt;
    const days =
      remindedAt === undefined
        ? REMIND_FIRST_AFTER_DAYS
        : REMIND_REPEAT_AFTER_DAYS;
    return at - since >= days * DAY_MS - REMIND_SLACK_MS ? 'regular' : 'none';
  }

  /**
   * Открыта ли раньше `other`: по моменту открытия, при равенстве — по
   * `uuid`, чтобы порядок не зависел от порядка выборки.
   */
  isOpenedBefore(other: TaskAr): boolean {
    const mine = this.state.createdAt;
    const theirs = other.state.createdAt;
    return mine === theirs ? this.uuid < other.uuid : mine < theirs;
  }

  // ── Запись ──

  /**
   * Новые идентификаторы и срок владельца у открытой задачи; момент открытия
   * не двигается — возраст задачи от первого появления (Р-1). Те же `refs` и
   * срок — `'unchanged'` без записи: суточная сверка не переписывает задачи.
   * Закрытая — без изменений (Р-2).
   */
  refresh(
    refs: TaskRefs,
    expiresAt: Timestamp | undefined,
    at: Timestamp,
  ): Result<'refreshed' | 'unchanged', never> {
    if (
      !this.isOpen() ||
      (this.hasRefs(refs) && this.state.expiresAt === expiresAt)
    ) {
      return ok('unchanged');
    }
    return this.change(at, (draft) => {
      draft.refs = { ...refs };
      draft.expiresAt = expiresAt;
      return ok('refreshed');
    });
  }

  /** Те же ключи и значения `refs`. */
  private hasRefs(refs: TaskRefs): boolean {
    const mine = this.state.refs;
    const keys = Object.keys(mine);
    return (
      keys.length === Object.keys(refs).length &&
      keys.every((k) => mine[k] === refs[k])
    );
  }

  /**
   * Закрыть с исходом. Закрытая — повтор без изменений и без отказа (Р-3):
   * задача могли закрыть дважды — решение и сверка.
   */
  close(outcome: TaskOutcome, at: Timestamp): Result<void, never> {
    return this.transition('close', at, (draft) => {
      draft.outcome = outcome;
      draft.closedAt = at;
      return ok();
    });
  }

  /**
   * Срок задачи вышел — закрыть исходом `expired` и событие `expired` с
   * конвертом задачи: сообщение о закрытии решает владелец. Срок не наступил,
   * срока нет или задача уже закрыта — `'unchanged'` без записи и события.
   */
  expire(at: Timestamp): Result<'expired' | 'unchanged', never> {
    if (!this.isOpen() || !this.isExpired(at)) return ok('unchanged');
    const { kind, key, refs, executorId } = this.state;
    const closed = this.transition('close', at, (draft, emit) => {
      draft.outcome = 'expired';
      draft.closedAt = at;
      emit(
        TaskEvents.expired.make({ kind, key, refs: { ...refs }, executorId }),
      );
      return ok();
    });
    return closed.ok ? ok('expired') : closed;
  }

  /**
   * Напомнили исполнителю о задаче в `at`: отметка `remindedAt` и событие
   * `reminded`; `first` — по эпизоду задачи раньше не напоминали никому
   * (решает `TaskReminders`).
   */
  remind(at: Timestamp, first: boolean): Result<void, never> {
    const { kind, key, refs, executorId } = this.state;
    return this.change(at, (draft, emit) => {
      draft.remindedAt = at;
      emit(
        TaskEvents.reminded.make({
          kind,
          key,
          refs: { ...refs },
          executorId,
          first,
        }),
      );
      return ok();
    });
  }

  /**
   * Сводка исполнителю этой задачи — событие `remindersDue`. Агрегата
   * исполнителя у модуля нет, а события публикуют только агрегаты: сводку
   * несёт одна из задач сводки (`TaskReminders` — последняя, чтобы сводка
   * ушла, только если записаны все её отметки).
   */
  announceReminders(due: RemindersDue, at: Timestamp): Result<void, never> {
    const { executorId } = this.state;
    return this.change(at, (_draft, emit) => {
      emit(
        TaskEvents.remindersDue.make({
          executorId,
          tasks: due.tasks.map((task) => ({ ...task, refs: { ...task.refs } })),
          total: due.total,
        }),
      );
      return ok();
    });
  }

  /** Задача для исполнителя — выход `listMyTasks`. */
  override view(): TaskView {
    return {
      taskId: this.uuid,
      kind: this.state.kind,
      key: this.state.key,
      refs: { ...this.state.refs },
      openedAt: this.state.createdAt,
    };
  }
}
