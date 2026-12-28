/**
 * `_app.ts` — сборка приложения для скриптов, вызывающих UC от имени модератора.
 *
 * Корень сборки `OpenSchoolApp` (D-50) над каталогом данных, субъект — модератор
 * Nur из резолвера приложения (гость недопустим: он видел бы не то, что
 * модератор), вызов — `dispatch` (D-49). Таймеры job'ов не запускаются.
 */
import {
  DataDirGuard,
  type Logger,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  U7_SCHOOL_STATIC,
  usersSource,
} from '@o-scl/assembly';
import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import {
  type AnyModuleDef,
  type AnyUseCaseDef,
  type Caller,
  type DomainError,
  type InputOf,
  type OutputOf,
  type Result,
  SystemCaller,
  UseCaseDef,
  type UserCaller,
} from 'dmg-core';
import {
  type JobReport,
  ModuleFacades,
  type RoutableFacade,
  Trace,
} from 'dmg-core/app';
import type { OpenPolisSource } from 'open-polis/connect';

/** UUID автора-ментора (Нур) — субъект запросов скриптов. */
export const NUR_UUID = '8d9a56f6-51e7-49f0-ba58-2832b157e718';

/** Субъект запросов: модератор из резолвера приложения. */
type ModeratorCaller = UserCaller<OpenSchoolSubject>;

/** Отказ UC: то, что скрипту нужно для сообщения оператору. */
export type UcRejection = { code: string; label: string; payload?: unknown };

/** Приложение и субъект модератора: один экземпляр на запуск скрипта. */
export class ScriptApp {
  private constructor(
    private readonly app: OpenSchoolApp,
    private readonly caller: ModeratorCaller,
  ) {}

  /**
   * Собирает приложение над каталогом `dbDir` (по умолчанию `DB_DIR` или
   * `data`), люди — по `USERS_URL` или из каталога,
   * полисы — `openPolis`, без него — в памяти: `POLIS_URL` не берётся (D-OS-27).
   * `schoolPolisId` нужен, когда потоки читает само приложение по адресу polis.
   * Каталог не годен (`DataDirGuard`; при `schoolPolisId` — и если половин
   * потоков ещё нет), пользователя `NUR_UUID` в нём нет,
   * он не модератор или сервис людей молчит — исключение.
   */
  static async create(
    options: {
      dbDir?: string;
      logger?: Logger;
      openPolis?: OpenPolisSource;
      schoolPolisId?: string;
    } = {},
  ): Promise<ScriptApp> {
    const dbDir = options.dbDir ?? process.env.DB_DIR ?? 'data';
    const id = options.schoolPolisId;
    const users = usersSource(dbDir, process.env.USERS_URL);
    const switched = id === undefined ? undefined : options.openPolis;
    await new DataDirGuard(dbDir, 'development', users, switched).ensureReady();
    const app = new OpenSchoolApp(
      {
        mode: 'development',
        dbDir,
        users,
        openPolis: options.openPolis ?? polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      {
        ...(options.logger && { logger: options.logger }),
        ...(id !== undefined && {
          school: {
            polis: { id, namePrefix: U7_SCHOOL_STATIC.polis.namePrefix },
          },
        }),
      },
    );
    const read = await app.callers.resolve(NUR_UUID, ScriptApp.trace());
    if (!read.ok) {
      throw new Error(
        `пользователь ${NUR_UUID} не прочитан: ${read.error.code}`,
      );
    }
    const caller = read.value;
    if (caller.kind !== 'user') {
      throw new Error(
        `пользователь ${NUR_UUID} не найден: ` +
          'скрипт работает от имени модератора, гостевой субъект недопустим',
      );
    }
    if (!caller.user.isModerator()) {
      throw new Error(
        `пользователь ${NUR_UUID} по ${dbDir}/members/members.json не модератор: ` +
          'скрипт работает от имени модератора',
      );
    }
    return new ScriptApp(app, caller);
  }

  /**
   * Вызов UC от самого приложения, без человека: так в polis пишут участников и
   * исходы. `name` — какой скрипт это делает.
   */
  async runAsApp<M extends AnyModuleDef, D extends M['useCases'][number]>(
    name: string,
    moduleDef: M,
    ucDef: D,
    input: InputOf<D>,
  ): Promise<Result<OutputOf<D>, UcRejection>> {
    const from = { kind: 'app', module: 'scripts', name } as const;
    return this.dispatch(moduleDef, ucDef, input, new SystemCaller(from));
  }

  /** Вызов UC от названного лица: так в polis пишут то, что человек сделал сам. */
  async runFrom<M extends AnyModuleDef, D extends M['useCases'][number]>(
    caller: Caller,
    moduleDef: M,
    ucDef: D,
    input: InputOf<D>,
  ): Promise<Result<OutputOf<D>, DomainError>> {
    return this.dispatch(moduleDef, ucDef, input, caller);
  }

  /** Один прогон задания приложения, как по расписанию. */
  async runJob<M extends AnyModuleDef, D extends M['jobs'][number]>(
    moduleDef: M,
    jobDef: D,
  ): Promise<Result<JobReport, DomainError>> {
    return this.app.apiApp.runJob(moduleDef, jobDef, Trace.forJob(jobDef));
  }

  /** Фасад модуля для классов, что читают соседа через `ModuleFacades`. */
  facadesOf(moduleDef: AnyModuleDef): ModuleFacades {
    const facade: RoutableFacade = {
      serves: (uc) => moduleDef.useCases.some((it) => it === uc),
      handle: async (uc, input, caller) => {
        const res = await this.dispatch(moduleDef, uc, input, caller);
        return res as Awaited<ReturnType<typeof facade.handle<typeof uc>>>;
      },
    };
    return new ModuleFacades([facade]);
  }

  /** Вызов UC модуля через `dispatch`: `Result` с кодом отказа, без исключений. */
  async run<M extends AnyModuleDef, D extends M['useCases'][number]>(
    moduleDef: M,
    ucDef: D,
    input: InputOf<D>,
  ): Promise<Result<OutputOf<D>, UcRejection>> {
    return this.dispatch(moduleDef, ucDef, input, this.caller);
  }

  private async dispatch<
    M extends AnyModuleDef,
    D extends M['useCases'][number],
  >(
    moduleDef: M,
    ucDef: D,
    input: InputOf<D>,
    caller: Caller,
  ): Promise<Result<OutputOf<D>, DomainError>> {
    const res = await this.app.apiApp.dispatch(
      moduleDef,
      UseCaseDef.commandOf(ucDef as AnyUseCaseDef, input as never),
      caller,
      ScriptApp.trace(),
    );
    return res as Result<OutputOf<D>, DomainError>;
  }

  /** Свой запрос на вызов: две команды под одним id — `REQUEST_CONFLICT`. */
  private static trace(): Trace {
    return Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: 'cli' },
    });
  }
}
