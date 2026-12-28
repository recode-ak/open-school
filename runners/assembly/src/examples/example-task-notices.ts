import {
  CloseAppTaskUcDef,
  GetTaskUcDef,
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SyncAppTasksUcDef,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import {
  type EventOf,
  GuestCaller,
  type Identified,
  type OutputOf,
} from 'dmg-core';
import {
  InProcReplayStore,
  type ModuleClient,
  type ModuleDeps,
  type ModuleFactory,
  remoteModule,
  type Trace,
} from 'dmg-core/app';

type Task = OutputOf<typeof ListAppTasksUcDef>[number];
type Notice =
  | EventOf<typeof TaskNoticeEvents.opened>
  | EventOf<typeof TaskNoticeEvents.settled>;
type Client = ModuleClient<typeof ProjectsModuleDef, Identified>;

const WRITES: ReadonlySet<string> = new Set([
  OpenAppTaskUcDef.name,
  CloseAppTaskUcDef.name,
  SyncAppTasksUcDef.name,
]);

/**
 * Вести о делах школы для мира без сервиса polis: polis в памяти их не шлёт, а
 * без них никому не скажут о новой задаче. Дела сравниваются до и после каждой
 * записи, разница уходит в шину приложения — как её отдала бы шина polis.
 * Одновременные записи дадут весть дважды — приём к повтору готов.
 *
 * @see ../../tests/open-school-app.examples.test.ts
 */
export class ExampleTaskNotices {
  constructor(
    private readonly app: string,
    private readonly projects: ModuleFactory<Identified>,
  ) {}

  /** Тот же модуль проектов, но с вестями. */
  factory(): ModuleFactory<Identified> {
    return {
      def: ProjectsModuleDef,
      create: (deps) => {
        const inner = this.projects.create(deps) as unknown as Client;
        // Отсев повторов у обёртки свой: на общем вызов внутреннего модуля
        // выглядел бы вторым запросом с тем же `requestId`.
        const { app } = deps;
        const replay = new InProcReplayStore({ clock: app.clock });
        const client: Client = {
          dispatch: async (command, caller, trace) => {
            if (!WRITES.has(command.uc)) {
              return inner.dispatch(command, caller, trace);
            }
            const before = await this.open(inner, trace);
            const res = await inner.dispatch(command, caller, trace);
            if (res.ok) {
              const after = await this.open(inner, trace);
              const { quiet } = command.input as { quiet?: boolean };
              if (!quiet) this.opened(before, after, deps, trace);
              await this.settled(before, after, inner, deps, trace);
            }
            return res;
          },
        };
        return remoteModule(ProjectsModuleDef, client, {
          ...deps,
          app: { ...app, replay },
        });
      },
    };
  }

  /** Открытые дела приложения; polis молчит — сравнивать не с чем. */
  private async open(client: Client, trace: Trace): Promise<readonly Task[]> {
    const res = await client.dispatch(
      ListAppTasksUcDef.command({ app: this.app }),
      new GuestCaller(),
      trace,
    );
    return res.ok ? res.value : [];
  }

  private opened(
    before: readonly Task[],
    after: readonly Task[],
    deps: ModuleDeps,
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
        this.publish(notice, taskId, deps, trace);
      }
    }
  }

  private async settled(
    before: readonly Task[],
    after: readonly Task[],
    client: Client,
    deps: ModuleDeps,
    trace: Trace,
  ): Promise<void> {
    const still = new Set(after.map(({ taskId }) => taskId));
    for (const { taskId, polis, app } of before) {
      if (still.has(taskId)) continue;
      const res = await client.dispatch(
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
      this.publish(notice, taskId, deps, trace);
    }
  }

  private publish(
    notice: Notice,
    taskId: string,
    { app: { bus, clock } }: ModuleDeps,
    trace: Trace,
  ): void {
    void bus.publish({
      ...notice,
      eventId: crypto.randomUUID(),
      occurredAt: clock(),
      aggregateId: taskId,
      ...trace.toEnvelope(),
    });
  }
}
