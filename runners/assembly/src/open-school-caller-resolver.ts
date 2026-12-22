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
  type Result,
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
    return this.personOf(res, 'user.getUserAccount');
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
    const caller = this.personOf(res, 'user.getUserByTelegramId');
    return res.ok && res.value.nick !== undefined
      ? { caller, nick: res.value.nick }
      : { caller };
  }

  /** Разбор результата чтения пользователя: `Ok` → человек, `NOT_FOUND` → гость. */
  private personOf<E extends { code: string }>(
    res: Result<UserView, E>,
    uc: string,
  ): PersonCaller<OpenSchoolSubject> {
    if (!res.ok) {
      if (res.error.code === UserErrors.NOT_FOUND.code)
        return new GuestCaller();
      throw new Error(`Резолвер Caller: ${uc} вернул ${res.error.code}`);
    }
    return new UserCaller(
      OpenSchoolSubject.of({
        account: res.value,
        school: this.roster.rolesOf(res.value.uuid),
      }),
    );
  }
}
