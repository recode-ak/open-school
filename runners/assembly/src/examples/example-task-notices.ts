import {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import type { Identified } from 'dmg-core';
import {
  InProcReplayStore,
  type ModuleClient,
  type ModuleFactory,
  remoteModule,
} from 'dmg-core/app';
import { ExampleNoticeBus } from './example-notice-bus';
import { ExampleTaskDiff } from './example-task-diff';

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
        const tasks = new ExampleTaskDiff(
          this.app,
          inner,
          new ExampleNoticeBus(app),
        );
        const client: Client = {
          dispatch: (command, caller, trace) => {
            const run = () => inner.dispatch(command, caller, trace);
            if (!WRITES.has(command.uc)) return run();
            const { quiet } = command.input as { quiet?: boolean };
            return tasks.around(run, trace, { quiet });
          },
        };
        return remoteModule(ProjectsModuleDef, client, {
          ...deps,
          app: { ...app, replay },
        });
      },
    };
  }
}
