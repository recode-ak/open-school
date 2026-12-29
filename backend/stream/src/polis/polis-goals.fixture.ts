import {
  type AddGoalUcDef,
  type CloseAppTaskUcDef,
  type CompleteProjectUcDef,
  type CreateProjectUcDef,
  type OpenAppTaskUcDef,
  ProjectErrors,
  type StartGoalUcDef,
  type StopProjectUcDef,
  type SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { type DomainError, type InputOf, ok, type Result } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import type { FakeGoal, FakeTask } from './polis-goals.fixture.types';

/** Ответ polis; какие отказы ждать, знает вызвавшая операция. */
type Reply = Result<object, DomainError>;

/**
 * Цели и задачи polis в памяти: из договора — то, на что опирается учёба:
 * занятые id и имя, вложенность, открытое внутри, остановка вглубь. Проекта,
 * которого здесь не заводили, заглушка не проверяет: проекты самих потоков
 * тесты не заводят.
 *
 * @see ./polis-goals.fixture.test.ts
 */
export class PolisGoals {
  private readonly byId = new Map<string, FakeGoal>();
  private opened: readonly FakeTask[] = [];
  private count = 0;

  create(input: InputOf<typeof CreateProjectUcDef>): Reply {
    const { projectId = this.nextId(), polisId, name, result } = input;
    return this.put({ projectId, polisId, name, result, state: 'open' });
  }

  add(input: InputOf<typeof AddGoalUcDef>): Reply {
    const { projectId = this.nextId(), goalId, name, result } = input;
    // Id занят — ответ раньше всего, что стало с внешней
    if (this.byId.has(projectId)) {
      return ProjectErrors.ID_TAKEN.err({ projectId });
    }
    const outer = this.byId.get(goalId);
    if (outer === undefined)
      return ProjectErrors.NOT_FOUND.err({ projectId: goalId });
    if (outer.state !== 'open') return PolisGoals.isClosed(outer);
    const { polisId } = outer;
    return this.put({
      projectId,
      polisId,
      goalId,
      name,
      result,
      state: 'open',
    });
  }

  start({ projectId }: InputOf<typeof StartGoalUcDef>): Reply {
    const goal = this.byId.get(projectId);
    if (goal === undefined) return ok({});
    if (goal.goalId === undefined) return ProjectErrors.NOT_NESTED.err();
    if (goal.state !== 'open') return PolisGoals.isClosed(goal);
    if (goal.isStarted) {
      return ProjectErrors.GOAL_WRONG_STATE.err({ step: 'started' });
    }
    this.byId.set(projectId, { ...goal, isStarted: true });
    return ok({});
  }

  complete({ projectId, words }: InputOf<typeof CompleteProjectUcDef>): Reply {
    const goal = this.byId.get(projectId);
    if (goal === undefined) return ok({});
    if (goal.state !== 'open') return PolisGoals.isClosed(goal);
    const inside = this.openInside(projectId);
    const tasks = this.tasksOf([goal, ...inside]);
    if (inside.length + tasks.length > 0) {
      return PolisGoals.insideOpen(inside, tasks);
    }
    return this.finish([goal], 'completed', words);
  }

  stop({ projectId, reason }: InputOf<typeof StopProjectUcDef>): Reply {
    const goal = this.byId.get(projectId);
    if (goal === undefined) return ok({});
    if (goal.state !== 'open') return PolisGoals.isClosed(goal);
    const all = [goal, ...this.openInside(projectId)];
    const tasks = this.tasksOf(all);
    if (tasks.length > 0) return PolisGoals.insideOpen([], tasks);
    return this.finish(all, 'stopped', reason);
  }

  open({ quiet: _, ...input }: InputOf<typeof OpenAppTaskUcDef>): Reply {
    const goal = this.byId.get(input.goalId ?? '');
    if (goal && goal.state !== 'open') return PolisGoals.isClosed(goal);
    const same = this.opened.find(PolisGoals.isSame(input));
    const task = { ...input, taskId: same?.taskId ?? this.nextId() };
    this.opened = [...this.opened.filter((it) => it !== same), task];
    return ok({ taskId: task.taskId, openedFor: same ? [] : input.personIds });
  }

  close(input: Pick<InputOf<typeof CloseAppTaskUcDef>, 'kind' | 'key'>) {
    const before = this.opened.length;
    const isSame = PolisGoals.isSame(input);
    this.opened = this.opened.filter((it) => !isSame(it));
    return ok({ closed: this.opened.length < before });
  }

  sync({ kind, items }: InputOf<typeof SyncAppTasksUcDef>) {
    const before = this.tasks(kind);
    const keys = new Set(items.map(({ key }) => key));
    const extra = before.filter(({ key }) => !keys.has(key));
    for (const task of extra) this.close(task);
    const refused = items.flatMap((item) => {
      const opened = this.open({ ...item, kind });
      return opened.ok ? [] : [{ key: item.key, code: opened.error.code }];
    });
    const added = this.tasks(kind).length - (before.length - extra.length);
    return ok({ opened: added, closed: extra.length, refused });
  }

  /** Открытые задачи; `kind` — одного вида. */
  tasks(kind?: string): readonly FakeTask[] {
    return this.opened.filter((it) => kind === undefined || it.kind === kind);
  }

  /** Все цели деревом: вложенные — с отступом под своей, не начатые — «next». */
  goals(): string[] {
    const lines = (goalId: string | undefined, indent: string): string[] =>
      [...this.byId.values()]
        .filter((it) => it.goalId === goalId)
        .flatMap((it) => [
          [
            `${indent}${it.name}: ${PolisGoals.standing(it)}`,
            ...(it.said ? [it.said] : []),
          ].join(' — '),
          ...lines(it.projectId, `${indent}  `),
        ]);
    return lines(undefined, '');
  }

  private put(goal: FakeGoal): Reply {
    const { projectId, name } = goal;
    if (this.byId.has(projectId)) {
      return ProjectErrors.ID_TAKEN.err({ projectId });
    }
    const isTaken = [...this.byId.values()].some(
      (it) =>
        it.polisId === goal.polisId &&
        it.goalId === goal.goalId &&
        PolisGoals.plain(it.name) === PolisGoals.plain(name),
    );
    if (isTaken) return ProjectErrors.NAME_TAKEN.err({ name });
    this.byId.set(projectId, goal);
    return ok({ projectId });
  }

  private finish(
    goals: readonly FakeGoal[],
    state: 'completed' | 'stopped',
    said: string | undefined,
  ) {
    for (const goal of goals) {
      const closed = said === undefined ? { state } : { state, said };
      this.byId.set(goal.projectId, { ...goal, ...closed });
    }
    return ok({});
  }

  /** Открытые цели внутри, на любой глубине. */
  private openInside(projectId: string): readonly FakeGoal[] {
    return [...this.byId.values()]
      .filter((it) => it.goalId === projectId && it.state === 'open')
      .flatMap((it) => [it, ...this.openInside(it.projectId)]);
  }

  private tasksOf(goals: readonly FakeGoal[]): readonly FakeTask[] {
    const ids = new Set(goals.map(({ projectId }) => projectId));
    return this.opened.filter(({ goalId = '' }) => ids.has(goalId));
  }

  private nextId(): string {
    this.count += 1;
    return testUuid(5_000 + this.count);
  }

  private static isSame({ kind, key }: { kind: string; key: string }) {
    return (it: FakeTask) => it.kind === kind && it.key === key;
  }

  /** Регистр и лишние пробелы в имени не в счёт. */
  private static plain(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private static standing({ goalId, isStarted, state }: FakeGoal): string {
    return goalId && !isStarted && state === 'open' ? 'next' : state;
  }

  private static isClosed({ state }: FakeGoal) {
    return ProjectErrors.CLOSED.err({ state });
  }

  private static insideOpen(
    goals: readonly FakeGoal[],
    tasks: readonly FakeTask[],
  ) {
    return ProjectErrors.INSIDE_OPEN.err({
      projects: goals.map(({ projectId, name }) => ({ projectId, name })),
      polises: [],
      tasks: tasks.map(({ taskId, text }) => ({ taskId, text })),
    });
  }
}
