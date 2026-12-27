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
  usersSource,
} from '@o-scl/assembly';
import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import {
  type AnyModuleDef,
  type AnyUseCaseDef,
  type InputOf,
  type OutputOf,
  type Result,
  UseCaseDef,
  type UserCaller,
} from 'dmg-core';
import { Trace } from 'dmg-core/app';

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
    private readonly trace: Trace,
  ) {}

  /**
   * Собирает приложение над каталогом `dbDir` (по умолчанию `DB_DIR` или
   * `data`), люди — по `USERS_URL` или из каталога,
   * полисы — в памяти: `POLIS_URL` не берётся (D-OS-27). Каталог не годен (`DataDirGuard`), пользователя `NUR_UUID` в нём нет,
   * он не модератор или сервис людей молчит — исключение.
   */
  static async create(
    options: { dbDir?: string; logger?: Logger } = {},
  ): Promise<ScriptApp> {
    const dbDir = options.dbDir ?? process.env.DB_DIR ?? 'data';
    const users = usersSource(dbDir, process.env.USERS_URL);
    await new DataDirGuard(dbDir, 'development', users).ensureReady();
    const app = new OpenSchoolApp(
      {
        mode: 'development',
        dbDir,
        users,
        openPolis: polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      options.logger ? { logger: options.logger } : {},
    );
    const trace = Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: 'cli' },
    });
    const read = await app.callers.resolve(NUR_UUID, trace);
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
    return new ScriptApp(app, caller, trace);
  }

  /** Вызов UC модуля через `dispatch`: `Result` с кодом отказа, без исключений. */
  async run<M extends AnyModuleDef, D extends M['useCases'][number]>(
    moduleDef: M,
    ucDef: D,
    input: InputOf<D>,
  ): Promise<Result<OutputOf<D>, UcRejection>> {
    const res = await this.app.apiApp.dispatch(
      moduleDef,
      UseCaseDef.commandOf(ucDef as AnyUseCaseDef, input as never),
      this.caller,
      this.trace,
    );
    return res as Result<OutputOf<D>, UcRejection>;
  }
}
