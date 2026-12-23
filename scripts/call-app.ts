/**
 * `call-app.ts` — фабрика приложения для `dmg-core call` (секция `call` в
 * `.dmg/config.json`).
 *
 * Корень сборки `OpenSchoolApp` над каталогом `dataDir` со школой
 * `TEST_SCHOOL` в режиме `development` (как `_app.ts`): школа бота вызываемым
 * UC не нужна. `start()` не объявлен: таймеры Job в одноразовом вызове не
 * нужны, реакции подписываются в конструкторе приложения. Каталог приходит
 * аргументом, негодный — отказ до сборки (`DataDirGuard`). Из окружения — только
 * `USERS_URL`: с ним люди — в живом сервисе, и команды `user` правят их даже на
 * копии каталога.
 *
 * Поверх пакета — два отказа, которых у `dmg-core call` нет: команды «только
 * через бота» (`BotOnlyCommands`) и неизвестный `--user`.
 *
 * @see node_modules/dmg-core/docs/guides/call.md
 */
import {
  DataDirGuard,
  OpenSchoolApp,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import { OpenSchoolAppDef } from '@o-scl/domain';
import { type AnyUseCaseDef, ErrorDef, ok } from 'dmg-core';
import type { CallApp } from 'dmg-core/cli';
import * as v from 'valibot';
import { BotOnlyCommands } from './bot-only-commands';

/** Отказы ручного вызова: их нет в домене, это частное продукта. */
const CallErrors = ErrorDef.define('CALL', {
  BOT_ONLY: {
    kind: 'access',
    label: 'Команда выполняется только через бота',
    description:
      'Telegram-половину команды (тема, уведомления, группа) делает только бот: из ручного вызова домен записался бы, а она нет.',
    payload: v.object({ uc: v.string(), event: v.string() }),
  },
  USER_NOT_FOUND: {
    kind: 'not_found',
    label: 'Пользователь не найден',
    description:
      'Вызывающий `--user` не найден: от имени гостя ручной вызов не идёт.',
    payload: v.object({ user: v.string() }),
  },
});

class OpenSchoolCallApp {
  private readonly botOnly = BotOnlyCommands.openSchool();

  private constructor(private readonly app: OpenSchoolApp) {}

  static async over(
    dataDir: string,
    usersUrl: string | undefined,
  ): Promise<CallApp> {
    const users = usersSource(dataDir, usersUrl);
    await new DataDirGuard(dataDir, 'development', users).ensureReady();
    const app = new OpenSchoolApp({
      mode: 'development',
      dbDir: dataDir,
      users,
      communityGroup: TEST_SCHOOL.communityGroup,
      studentGroup: TEST_SCHOOL.studentGroup,
    });
    return new OpenSchoolCallApp(app).shape();
  }

  private shape(): CallApp {
    return {
      api: {
        dispatchByName: async (module, command, caller, trace) => {
          const event = this.botEventOf(module, command.uc);
          if (event !== undefined) {
            return CallErrors.BOT_ONLY.err({
              uc: `${module}.${command.uc}`,
              event,
            });
          }
          return this.app.apiApp.dispatchByName(module, command, caller, trace);
        },
      },
      callers: {
        resolve: async (user, trace) => {
          const caller = await this.app.callers.resolve(user, trace);
          if (user !== undefined && caller.kind === 'guest') {
            return CallErrors.USER_NOT_FOUND.err({ user });
          }
          return ok(caller);
        },
      },
    };
  }

  /** Событие бота, до которого доходит UC; неизвестный UC — не наш отказ (пакет вернёт «не найден»). */
  private botEventOf(module: string, uc: string): string | undefined {
    const def: AnyUseCaseDef | undefined = OpenSchoolAppDef.modules
      .find((m) => m.name === module)
      ?.useCases.find((d) => d.name === uc);
    return def === undefined ? undefined : this.botOnly.botEventOf(def);
  }
}

export default (dataDir: string): Promise<CallApp> =>
  OpenSchoolCallApp.over(dataDir, process.env.USERS_URL);
