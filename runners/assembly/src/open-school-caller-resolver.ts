import {
  GetMemberUcDef,
  MemberErrors,
  MemberModuleDef,
  type MemberView,
  OpenSchoolSubject,
} from '@o-scl/domain/member/contract';
import {
  GetUserByTelegramIdUcDef,
  GetUsersByIdsUcDef,
  UserErrors,
  UserModuleDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import {
  CoreErrors,
  GuestCaller,
  type Identified,
  type OperationRef,
  ok,
  type PersonCaller,
  type Result,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import type { ApiApp, Trace } from 'dmg-core/app';
import type { UsersUnavailable } from 'open-users/connect';
import type { SchoolRoster } from './school/school-roster';

/**
 * Откуда вызовы `user` и `member` при разборе вызывающего (D-51): эти UC —
 * только для системы, резолвер — вход корня сборки.
 */
const RESOLVER: OperationRef = {
  kind: 'app',
  module: 'open-school-app',
  name: 'resolveCaller',
};

/** Кто пришёл; отказ — сервис людей молчит, а в копии человека нет. */
type Recognized = Result<PersonCaller<OpenSchoolSubject>, UsersUnavailable>;

/**
 * Резолвер `Caller` приложения: идентичность из транспорта →
 * человек на входе. Пользователя читает модуль `user`, участника — `member`,
 * оба от системы; субъект — `OpenSchoolSubject` (D-OS-24) из них и списка
 * школы, в обоих входах. Нет идентичности или пользователя нет — гость;
 * участника нет — человек без ролей платформы. Сервис людей молчит — отказ
 * `SERVICE_UNAVAILABLE`, а не гость. Прочий отказ UC — исключение
 * (ERR-01): тихий гость или человек без роли спрятал бы дефект транспорта,
 * данных или конфигурации за отказом в правах.
 */
export class OpenSchoolCallerResolver {
  private readonly system = new SystemCaller<OpenSchoolSubject>(RESOLVER);

  constructor(
    private readonly api: Pick<ApiApp<Identified>, 'dispatch'>,
    private readonly roster: SchoolRoster,
  ) {}

  async resolve(uuid: string | undefined, trace: Trace): Promise<Recognized> {
    if (uuid === undefined) return ok(new GuestCaller());
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUsersByIdsUcDef.command({ userIds: [uuid] }),
      this.system,
      trace,
    );
    if (!res.ok) return this.refusal(GetUsersByIdsUcDef.name, res.error);
    const { users, unavailable } = res.value;
    const known = users.find((user) => user.uuid === uuid);
    if (known !== undefined) return ok(await this.known(known, trace));
    return unavailable.includes(uuid)
      ? this.unavailable()
      : ok(new GuestCaller());
  }

  /**
   * Тот же разбор по telegramId (группа, доставка). Ник не сверяется: рядом с
   * одним номером его нет, и сверка сняла бы его у человека.
   */
  async resolveByTelegramId(
    telegramId: number,
    trace: Trace,
  ): Promise<Recognized> {
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUserByTelegramIdUcDef.command({ telegramId }),
      this.system,
      trace,
    );
    if (res.ok) return ok(await this.known(res.value, trace));
    return res.error.code === UserErrors.TELEGRAM_NOT_FOUND.code
      ? ok(new GuestCaller())
      : this.refusal(GetUserByTelegramIdUcDef.name, res.error);
  }

  private async known(
    account: UserView,
    trace: Trace,
  ): Promise<PersonCaller<OpenSchoolSubject>> {
    return new UserCaller(await this.subjectOf(account, trace));
  }

  /**
   * Субъект по записи человека, участнику и списку школы. Открыт для
   * `Visitors` пакета `open-users`: человека он читает сам, права — отсюда.
   */
  async subjectOf(account: UserView, trace: Trace): Promise<OpenSchoolSubject> {
    return OpenSchoolSubject.of({
      account,
      member: await this.memberOf(account.uuid, trace),
      school: this.roster.rolesOf(account.uuid),
    });
  }

  /** Участник человека: `NOT_FOUND` → не заведён, прочий отказ — исключение. */
  private async memberOf(
    uuid: string,
    trace: Trace,
  ): Promise<MemberView | undefined> {
    const res = await this.api.dispatch(
      MemberModuleDef,
      GetMemberUcDef.command({ uuid }),
      this.system,
      trace,
    );
    if (res.ok) return res.value;
    if (res.error.code === MemberErrors.NOT_FOUND.code) return undefined;
    throw new Error(
      `Резолвер Caller: member.getMember вернул ${res.error.code}`,
    );
  }

  /** Отказ чтения пользователя, который не значит «такого нет»; не сбой сервиса — исключение. */
  private refusal(uc: string, error: { readonly code: string }) {
    if (error.code === CoreErrors.SERVICE_UNAVAILABLE.code) {
      return this.unavailable();
    }
    throw new Error(`Резолвер Caller: user.${uc} вернул ${error.code}`);
  }

  private unavailable() {
    return CoreErrors.SERVICE_UNAVAILABLE.err({ service: UserModuleDef.name });
  }
}
