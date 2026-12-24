import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { type Identified, type OperationRef, SystemCaller } from 'dmg-core';
import {
  ApiApp,
  type AppMode,
  InProcEventBus,
  InProcInbox,
  InProcOutbox,
  InProcReplayStore,
  type OperationLog,
  Trace,
} from 'dmg-core/app';
import { type UsersSource, users } from 'open-users/connect';
import { appClock } from './app-clock';
import { ConsoleLogger } from './console-logger';
import type { Logger } from './logger';

/** Откуда вызов `user`: чтение людей мимо приложения. */
const FROM: OperationRef = {
  kind: 'app',
  module: 'open-school-app',
  name: 'schoolPeople',
};

/** Лог операций, который ничего не пишет: в каталоге данных следа не остаётся. */
const NO_OPLOG: OperationLog = { append: async () => {} };

/**
 * Люди школы для скриптов, которым нужны только имена и номера: без сборки
 * `OpenSchoolApp`, которая пишет в каталог лог операций. Подключён один модуль
 * `user`. В `production` люди из файла — исключение пакета.
 */
export class SchoolPeople {
  private readonly api: ApiApp<Identified>;

  /** `logger` — свой у того, чей вывод остаётся в терминале оператора. */
  constructor(
    source: UsersSource,
    mode: AppMode,
    logger: Logger = new ConsoleLogger(),
  ) {
    const bus = new InProcEventBus(logger);
    this.api = new ApiApp<Identified>(
      {
        bus,
        outbox: new InProcOutbox(bus),
        inbox: new InProcInbox(),
        replay: new InProcReplayStore({ clock: appClock }),
        clock: appClock,
        logger,
        mode,
        oplog: NO_OPLOG,
      },
      [users(source)],
    );
  }

  /**
   * Люди по uuid, список любой длины: кого нет ни в `users`, ни в
   * `unavailable`, того источник не знает. Сервис молчит — исключение: по
   * «никого нет» скрипт сделал бы неверный вывод.
   */
  async byIds(uuids: readonly string[]) {
    const res = await this.api.dispatch(
      UserModuleDef,
      GetUsersByIdsUcDef.command({ userIds: [...uuids] }),
      new SystemCaller(FROM),
      Trace.fromRequest({
        requestId: crypto.randomUUID(),
        channel: { name: 'cli' },
      }),
    );
    if (!res.ok) {
      throw new Error(`Люди не прочитаны: ${res.error.code}`);
    }
    return res.value;
  }
}
