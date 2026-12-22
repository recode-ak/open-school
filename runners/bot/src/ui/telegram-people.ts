import {
  GetTelegramAddressesUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { OpenSchoolUiSetDef } from '@o-scl/ui';
import { type OperationRef, SystemCaller, UserCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import type { TelegramPeopleSpec } from './telegram-people.types';

/** Откуда оболочка спрашивает номер: личный чат собеседника. */
const FROM: OperationRef = {
  kind: 'app',
  module: OpenSchoolUiSetDef.name,
  name: 'telegramPeople',
};

/** Личность и собеседник беседы: telegramId отправителя ↔ uuid человека. */
export class TelegramPeople {
  private readonly system = new SystemCaller(FROM);

  constructor(private readonly spec: TelegramPeopleSpec) {}

  /** uuid человека по telegramId отправителя; гость или нецифровой или не безопасное целое — `undefined`. */
  async uuidOf(sender: string): Promise<string | undefined> {
    if (!/^\d+$/.test(sender)) return undefined;
    const telegramId = Number(sender);
    if (!Number.isSafeInteger(telegramId)) return undefined;
    const caller = await this.spec.callers.resolveByTelegramId(
      telegramId,
      this.trace(),
    );
    return caller instanceof UserCaller ? caller.user.uuid : undefined;
  }

  /**
   * Личный чат человека (его telegramId строкой); неизвестный — `undefined`.
   * Отказ чтения — исключение: по `undefined` сообщение потерялось бы молча.
   */
  async peerOf(uuid: string): Promise<string | undefined> {
    const result = await this.spec.api.dispatch(
      UserModuleDef,
      GetTelegramAddressesUcDef.command({ userIds: [uuid] }),
      this.system,
      this.trace(),
    );
    if (!result.ok) {
      throw new Error(
        `TelegramPeople: user.getTelegramAddresses вернул ${result.error.code}`,
      );
    }
    const [address] = result.value.addresses;
    return address === undefined ? undefined : String(address.telegramId);
  }

  private trace(): Trace {
    return Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: this.spec.channel },
    });
  }
}
