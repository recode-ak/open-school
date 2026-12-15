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
import type { OpenTask } from './task.types';

export const TaskArDef = AggregateDef.define({
  name: 'task',
  label: 'Задача',
  description:
    'Дело, которое ждёт исполнителя: открывается и закрывается командами модуля-владельца, исполнитель видит свои открытые.',
  state: TaskState,
  statuses: {
    open: { label: 'Открыта' },
    closed: { label: 'Закрыта' },
  },
  transitions: {
    // Закрытие закрытой — повтор без изменений, не отказ (Р-3, D-135 ядра).
    close: { from: ['open'], to: 'closed', idempotent: true, rejects: {} },
  },
  events: { opened: TaskEvents.opened },
  errors: {},
});

type TaskEvent = EventsOf<typeof TaskArDef>;

/**
 * Агрегат задачи: конверт дела модуля-владельца для одного исполнителя.
 * Ошибок нет — модуль задач только хранит и отдаёт дела; событие одно —
 * «дело открыто» новой задачи, если открытие не тихое.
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
    const { kind, key, executorId } = input;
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

  /** Ключ дела у владельца. */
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

  /** Это дело вида `kind` с ключом `key` у владельца. */
  isFor(kind: string, key: string): boolean {
    return this.state.kind === kind && this.state.key === key;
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
   * Новые идентификаторы владельца у открытой задачи; момент открытия не
   * двигается — возраст дела от первого появления (Р-1). Те же `refs` —
   * `'unchanged'` без записи: суточная сверка не переписывает задачи.
   * Закрытая — без изменений (Р-2).
   */
  refresh(
    refs: TaskRefs,
    at: Timestamp,
  ): Result<'refreshed' | 'unchanged', never> {
    if (!this.isOpen() || this.hasRefs(refs)) {
      return ok('unchanged');
    }
    return this.change(at, (draft) => {
      draft.refs = { ...refs };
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
   * дело могли закрыть дважды — решение и сверка.
   */
  close(outcome: TaskOutcome, at: Timestamp): Result<void, never> {
    return this.transition('close', at, (draft) => {
      draft.outcome = outcome;
      draft.closedAt = at;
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
