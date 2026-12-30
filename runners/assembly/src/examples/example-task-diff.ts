import {
  GetTaskUcDef,
  ListAppTasksUcDef,
  type ProjectsModuleDef,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import { GuestCaller, type Identified, type OutputOf } from 'dmg-core';
import type { ModuleClient, Trace } from 'dmg-core/app';
import type { ExampleNoticeBus } from './example-notice-bus';

type Task = OutputOf<typeof ListAppTasksUcDef>[number];
type Client = ModuleClient<typeof ProjectsModuleDef, Identified>;

/**
 * Дела школы до и после записи в polis: разница уходит вестями «позвали» и
 * «кончилось». Одновременные записи дадут весть дважды — приём к повтору готов.
 */
export class ExampleTaskDiff {
  constructor(
    private readonly app: string,
    private readonly projects: Client,
    private readonly bus: ExampleNoticeBus,
  ) {}

  /** Выполняет запись; отказ вестей не даёт, `quiet` — о новых делах молчит. */
  async around<R extends { readonly ok: boolean }>(
    write: () => Promise<R>,
    trace: Trace,
    { quiet = false } = {},
  ): Promise<R> {
    const before = await this.open(trace);
    const res = await write();
    if (!res.ok) return res;
    const after = await this.open(trace);
    if (!quiet) this.opened(before, after, trace);
    await this.settled(before, after, trace);
    return res;
  }

  /** Открытые дела приложения; polis молчит — сравнивать не с чем. */
  private async open(trace: Trace): Promise<readonly Task[]> {
    const res = await this.projects.dispatch(
      ListAppTasksUcDef.command({ app: this.app }),
      new GuestCaller(),
      trace,
    );
    return res.ok ? res.value : [];
  }

  private opened(
    before: readonly Task[],
    after: readonly Task[],
    trace: Trace,
  ): void {
    const known = new Set(
      before.flatMap(({ taskId, people }) =>
        (people ?? []).map(({ person }) => `${taskId}:${person.personId}`),
      ),
    );
    for (const { taskId, polis, app, people } of after) {
      for (const { person } of people ?? []) {
        const { personId } = person;
        if (known.has(`${taskId}:${personId}`)) continue;
        const notice = TaskNoticeEvents.opened.make({
          app: this.app,
          taskId,
          polisId: polis.polisId,
          personId,
          ...(app && { kind: app.kind, key: app.key, refs: app.refs }),
        });
        this.bus.publish(notice, taskId, trace);
      }
    }
  }

  private async settled(
    before: readonly Task[],
    after: readonly Task[],
    trace: Trace,
  ): Promise<void> {
    const still = new Set(after.map(({ taskId }) => taskId));
    for (const { taskId, polis, app } of before) {
      if (still.has(taskId)) continue;
      const res = await this.projects.dispatch(
        GetTaskUcDef.command({ taskId }),
        new GuestCaller(),
        trace,
      );
      if (!res.ok) continue;
      const notice = TaskNoticeEvents.settled.make({
        app: this.app,
        taskId,
        polisId: polis.polisId,
        outcome: res.value.state,
        ...(app && { kind: app.kind, key: app.key }),
      });
      this.bus.publish(notice, taskId, trace);
    }
  }
}
