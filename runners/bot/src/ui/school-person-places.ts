import { UserCaller } from 'dmg-core';
import type { Trace } from 'dmg-core/app';
import type { PersonPlaces } from 'dmg-ui/server';
import type { SchoolPersonPlacesSpec } from './school-person-places.types';

/**
 * Место личности на показ экрана: часовой пояс человека, если задан, иначе
 * школы; язык один. Сбой резолвера идёт вверх: тот же сбой уронил бы сборку
 * экрана.
 */
export class SchoolPersonPlaces implements PersonPlaces {
  constructor(private readonly spec: SchoolPersonPlacesSpec) {}

  async place(uuid: string, trace: Trace) {
    const { callers, timeZone, locale } = this.spec;
    const caller = await callers.resolve(uuid, trace);
    return {
      locale,
      timeZone:
        caller instanceof UserCaller
          ? (caller.user.timeZone() ?? timeZone)
          : timeZone,
    };
  }
}
