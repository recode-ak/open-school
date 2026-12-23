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
  GuestCaller,
  type Identified,
  type OperationRef,
  type PersonCaller,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import type { ApiApp, Trace } from 'dmg-core/app';
import type { RecognizedPerson } from './open-school-caller-resolver.types';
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

/**
 * Резолвер `Caller` приложения: идентичность из транспорта →
 * человек на входе. Пользователя читает модуль `user`, участника — `member`,
 * оба от системы; субъект — `OpenSchoolSubject` (D-OS-24) из них и списка
 * школы, в обоих входах. Нет идентичности или пользователя нет — гость;
 * участника нет — человек без ролей платформы. Прочий отказ UC — исключение
 * (ERR-01): тихий гость или человек без роли спрятал бы дефект транспорта,
 * данных или конфигурации за отказом в правах.
 */
export class OpenSchoolCallerResolver {
  private readonly system = new SystemCaller<OpenSchoolSubject>(RESOLVER);

  constructor(
    private readonly api: Pick<ApiApp<Identified>, 'dispatch'>,
    private readonly roster: SchoolRoster,
  ) {}

  async resolve(
    uuid: string | undefined,
    trace: Trace,
  ): Promise<PersonCaller<OpenSchoolSubject>> {
    if (uuid === undefined) return new GuestCaller();
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUsersByIdsUcDef.command({ userIds: [uuid] }),
      this.system,
      trace,
    );
    if (!res.ok) throw this.fault(GetUsersByIdsUcDef.name, res.error);
    const known = res.value.users.find((user) => user.uuid === uuid);
    return known === undefined
      ? new GuestCaller()
      : this.personOf(known, trace);
  }

  /** Тот же разбор по telegramId (вход бота). */
  async resolveByTelegramId(
    telegramId: number,
    trace: Trace,
  ): Promise<PersonCaller<OpenSchoolSubject>> {
    const { caller } = await this.recognize(telegramId, trace);
    return caller;
  }

  /**
   * Кто пишет боту: вызывающий и ник его записи одним чтением
   * `user.getUserByTelegramId` от системы; участник — ещё одним.
   */
  async recognize(telegramId: number, trace: Trace): Promise<RecognizedPerson> {
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUserByTelegramIdUcDef.command({ telegramId }),
      this.system,
      trace,
    );
    if (!res.ok) {
      if (res.error.code !== UserErrors.TELEGRAM_NOT_FOUND.code) {
        throw this.fault(GetUserByTelegramIdUcDef.name, res.error);
      }
      return { caller: new GuestCaller() };
    }
    const { nick } = res.value;
    const caller = await this.personOf(res.value, trace);
    return nick === undefined ? { caller } : { caller, nick };
  }

  /** Вызывающий по записи человека, участнику и списку школы. */
  private async personOf(
    account: UserView,
    trace: Trace,
  ): Promise<UserCaller<OpenSchoolSubject>> {
    return new UserCaller(
      OpenSchoolSubject.of({
        account,
        member: await this.memberOf(account.uuid, trace),
        school: this.roster.rolesOf(account.uuid),
      }),
    );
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

  /** Отказ чтения пользователя, который не значит «такого нет». */
  private fault(uc: string, error: { readonly code: string }): Error {
    return new Error(`Резолвер Caller: user.${uc} вернул ${error.code}`);
  }
}
