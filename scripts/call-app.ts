/**
 * `call-app.ts` — фабрика приложения для `dmg-core call` (секция `call` в
 * `.dmg/config.json`).
 *
 * Корень сборки `OpenSchoolApp` над каталогом `dataDir` со школой
 * `TEST_SCHOOL` в режиме `development` (как `_app.ts`): школа бота вызываемым
 * UC не нужна. `start()` не объявлен: таймеры Job в одноразовом вызове не
 * нужны, реакции подписываются в конструкторе приложения. Каталог приходит
 * аргументом, негодный — отказ до сборки (`DataDirGuard`). Из окружения — только
 * `USERS_URL`: с ним люди читаются из живого сервиса. `POLIS_URL` не
 * берётся: запись с копии каталога ушла бы в живой polis (D-OS-27).
 *
 * Поверх пакета — три отказа, которых у `dmg-core call` нет: команды «только
 * через бота» (`BotOnlyCommands`), команды `user` при людях в сервисе — они
 * правили бы живых людей и с копии каталога — и неизвестный `--user`.
 *
 * @see node_modules/dmg-core/docs/guides/call.md
 */
import {
  DataDirGuard,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import { OpenSchoolAppDef } from '@o-scl/domain';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { type AnyUseCaseDef, ErrorDef } from 'dmg-core';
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
  PEOPLE_IN_SERVICE: {
    kind: 'access',
    label: 'Люди — в живом сервисе, ручной вызов их не правит',
    description:
      'Задан `USERS_URL`: команда модуля `user` изменила бы живого человека, даже когда каталог данных — копия.',
    payload: v.object({ uc: v.string() }),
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

  private constructor(
    private readonly app: OpenSchoolApp,
    private readonly peopleInService: boolean,
  ) {}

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
      openPolis: polisSource(undefined),
      communityGroup: TEST_SCHOOL.communityGroup,
      studentGroup: TEST_SCHOOL.studentGroup,
    });
    return new OpenSchoolCallApp(app, 'url' in users).shape();
  }

  private shape(): CallApp {
    return {
      api: {
        dispatchByName: async (module, command, caller, trace) =>
          this.refusalOf(module, command.uc) ??
          this.app.apiApp.dispatchByName(module, command, caller, trace),
      },
      callers: {
        resolve: async (user, trace) => {
          const caller = await this.app.callers.resolve(user, trace);
          return caller.ok &&
            caller.value.kind === 'guest' &&
            user !== undefined
            ? CallErrors.USER_NOT_FOUND.err({ user })
            : caller;
        },
      },
    };
  }

  /** Отказ команде до вызова; неизвестный UC — не наш отказ (пакет вернёт «не найден»). */
  private refusalOf(module: string, name: string) {
    const def: AnyUseCaseDef | undefined = OpenSchoolAppDef.modules
      .find((m) => m.name === module)
      ?.useCases.find((d) => d.name === name);
    if (def === undefined) return undefined;
    const uc = `${module}.${name}`;
    if (
      this.peopleInService &&
      module === UserModuleDef.name &&
      def.type === 'command'
    ) {
      return CallErrors.PEOPLE_IN_SERVICE.err({ uc });
    }
    const event = this.botOnly.botEventOf(def);
    return event === undefined
      ? undefined
      : CallErrors.BOT_ONLY.err({ uc, event });
  }
}

export default (dataDir: string): Promise<CallApp> =>
  OpenSchoolCallApp.over(dataDir, process.env.USERS_URL);
