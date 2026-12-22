import { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import {
  GetUserAccountUcDef,
  GetUserByTelegramIdUcDef,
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
 * Откуда вызов `user.getUserAccount` при разборе вызывающего (D-51): UC
 * только для системы, резолвер — вход корня сборки.
 */
const RESOLVER: OperationRef = {
  kind: 'app',
  module: 'open-school-app',
  name: 'resolveCaller',
};

/**
 * Резолвер `Caller` приложения: идентичность из транспорта →
 * человек на входе. Пользователя читает модуль `user` от системы; субъект —
 * `OpenSchoolSubject` (D-OS-24) из учётной записи и списка школы, в обоих
 * входах. Нет идентичности или пользователя нет — гость; прочий отказ UC —
 * исключение (ERR-01): тихий гость спрятал бы дефект транспорта или
 * конфигурации за отказом в правах.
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
      GetUserAccountUcDef.command({ uuid }),
      this.system,
      trace,
    );
    return res.ok
      ? this.personOf(res.value)
      : this.guestOf(res.error, 'user.getUserAccount');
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
   * `user.getUserByTelegramId` от системы.
   */
  async recognize(telegramId: number, trace: Trace): Promise<RecognizedPerson> {
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUserByTelegramIdUcDef.command({ telegramId }),
      this.system,
      trace,
    );
    if (!res.ok) {
      return { caller: this.guestOf(res.error, 'user.getUserByTelegramId') };
    }
    const { account, nick } = res.value;
    const caller = this.personOf(account);
    return nick === undefined ? { caller } : { caller, nick };
  }

  /** Человек по учётной записи и списку школы. */
  private personOf(account: UserView): UserCaller<OpenSchoolSubject> {
    return new UserCaller(
      OpenSchoolSubject.of({
        account,
        school: this.roster.rolesOf(account.uuid),
      }),
    );
  }

  /** Отказ чтения пользователя: `NOT_FOUND` → гость, прочий — исключение. */
  private guestOf(
    error: { readonly code: string },
    uc: string,
  ): GuestCaller<OpenSchoolSubject> {
    if (error.code === UserErrors.NOT_FOUND.code) return new GuestCaller();
    throw new Error(`Резолвер Caller: ${uc} вернул ${error.code}`);
  }
}
