import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type CoreError, CoreErrors, ok, type Result } from 'dmg-core';
import type { CallPolis } from './stream-polis-steps.types';

/** Имена людей, известные действию: ими названы новые цели студентов. */
export class StudentNames {
  /** Кого сервис людей не знает, у того имя пустое: спрашивать снова незачем. */
  private readonly byId = new Map<string, string>();

  constructor(private readonly call: CallPolis) {}

  all(): ReadonlyMap<string, string> {
    return this.byId;
  }

  /** Дочитать имена тех, о ком ещё не спрашивали; сервис молчит — отказ. */
  async learn(userIds: readonly string[]): Promise<Result<void, CoreError>> {
    const unknown = userIds.filter((it) => !this.byId.has(it));
    if (unknown.length === 0) return ok();
    const res = await this.call(GetUsersByIdsUcDef, { userIds: unknown });
    if (!res.ok || res.value.unavailable.length > 0) {
      return CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' });
    }
    for (const uuid of unknown) this.byId.set(uuid, '');
    for (const { uuid, name } of res.value.users) this.byId.set(uuid, name);
    return ok();
  }
}
