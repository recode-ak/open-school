import type { Server } from 'bun';
import { type Identified, Trace, UserCaller } from 'dmg-core';
import {
  ApiApp,
  type AppContext,
  CommandEndpoint,
  InProcReplayStore,
} from 'dmg-core/app';
import { expectOk, testAppContext } from 'dmg-core/testing';
import { type person, users } from 'open-users/connect';
import {
  EventFile,
  SplitOutbox,
} from '../../node_modules/open-polis/backend/app/src';
import {
  createPolisModule,
  PolisJsonRepo,
} from '../../node_modules/open-polis/backend/polis/src';
import {
  createProjectsModule,
  ProjectJsonRepo,
  TaskJsonRepo,
} from '../../node_modules/open-polis/backend/projects/src';
import {
  AnswerSqliteRepo,
  createQuestionnairesModule,
  questionnairesStore,
  RoundSqliteRepo,
  unlocked,
} from '../../node_modules/open-polis/backend/questionnaires/src';
import {
  ExternalPolisModuleDef,
  PolisModuleDef,
} from '../../node_modules/open-polis/platform/domain/src/polis/contract';
import {
  ExternalProjectsModuleDef,
  ProjectsModuleDef,
} from '../../node_modules/open-polis/platform/domain/src/projects/contract';
import {
  ExternalQuestionnairesModuleDef,
  QuestionnairesModuleDef,
} from '../../node_modules/open-polis/platform/domain/src/questionnaires/contract';

type Person = ReturnType<typeof person>;

/**
 * Сервис polis за настоящим HTTP, данные — в каталоге. Точки входа сервиса тег
 * `open-polis` не несёт, поэтому сборка своя — из модулей пакета: полисы,
 * проекты с делами и анкеты. Остальные переносу не нужны.
 */
export class PolisService {
  /** Часы сервиса: дальше стоят на этом миге. */
  readonly setNow: (at: number) => void;
  private readonly api: ApiApp<Identified>;
  private readonly server: Server<undefined>;

  constructor(dir: string, people: Person[]) {
    const { app, setNow } = testAppContext();
    this.setNow = setNow;
    this.api = PolisService.assemble(dir, people, app);
    const open = [
      ExternalPolisModuleDef,
      ExternalProjectsModuleDef,
      ExternalQuestionnairesModuleDef,
    ];
    const { handle } = new CommandEndpoint(this.api, open, app.logger);
    this.server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: handle });
  }

  get url(): string {
    return `http://127.0.0.1:${this.server.port}`;
  }

  /** Действие человека с полисом — внутри сервиса, как командой. */
  async act(uuid: string, uc: string, input: object): Promise<void> {
    const trace = Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: 'cli' },
    });
    const by = new UserCaller<Identified>({ uuid });
    const { name } = PolisModuleDef;
    expectOk(await this.api.dispatchByName(name, { uc, input }, by, trace));
  }

  async down(): Promise<void> {
    await this.server.stop(true);
  }

  private static assemble(
    dir: string,
    people: Person[],
    app: AppContext,
  ): ApiApp<Identified> {
    const { clock } = app;
    const records = new EventFile(`${dir}/events.json`);
    const store = questionnairesStore({
      path: `${dir}/questionnaires.db`,
      clock,
    });
    // Вести приложениям уносить некуда: они отсеиваются, записи остаются
    const modules = [ProjectsModuleDef, QuestionnairesModuleDef];
    const outbox = new SplitOutbox({ modules, records });
    // Как у настоящей сборки: повтор того же запроса узнаётся
    const replay = new InProcReplayStore({ clock });
    return new ApiApp<Identified>({ ...app, outbox, replay }, [
      users({ people }),
      {
        def: PolisModuleDef,
        create: (deps) =>
          createPolisModule({
            ...deps,
            polisRepo: new PolisJsonRepo(`${dir}/polis.polis.json`),
            records,
          }),
      },
      {
        def: ProjectsModuleDef,
        create: (deps) =>
          createProjectsModule({
            ...deps,
            projectRepo: new ProjectJsonRepo(`${dir}/projects.project.json`),
            taskRepo: new TaskJsonRepo(`${dir}/projects.task.json`),
            records,
          }),
      },
      {
        def: QuestionnairesModuleDef,
        create: (deps) =>
          createQuestionnairesModule({
            ...deps,
            roundRepo: new RoundSqliteRepo(store),
            answerRepo: new AnswerSqliteRepo(store),
            exclusive: unlocked,
          }),
      },
    ]);
  }
}
