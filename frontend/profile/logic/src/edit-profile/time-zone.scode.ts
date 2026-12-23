import { UserErrors } from '@o-scl/domain/user/contract';
import { People } from '@o-scl/fe-app';
import { TimeZoneScreenDef } from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { ProfileSubject } from '../profile-subject.types';
import { TimeZoneChoices } from '../time-zone-choices';

type Screen = typeof TimeZoneScreenDef;

/**
 * Код «Часового пояса»: зона из записи субъекта, её город и смещение от UTC
 * сейчас; в данных всегда зона школы (`school`, по ней идёт время, пока своя
 * не задана) — из сведений сборки. Список — `TimeZoneChoices.rows` с отметкой
 * текущей зоны. Выбор строки и текст с зоной остаются на этом
 * экране: он перечитывается и показывает новую зону. Часы — `now`, у сборки —
 * системные.
 *
 * @see ./time-zone.scode.test.ts
 */
export class TimeZoneScreenCode extends ScreenCode<Screen, ProfileSubject> {
  override readonly actions: Partial<ActionSteps<Screen, ProfileSubject>> = {
    pick: { done: () => TimeZoneScreenDef.at({}) },
    write: { done: () => TimeZoneScreenDef.at({}) },
  };

  constructor(
    private readonly schoolZone: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
  }

  override async load({
    read,
    context,
  }: LoadContext<Screen, ProfileSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    if (context.subject === undefined) {
      throw new Error('timeZone без субъекта');
    }
    const { uuid } = context.subject;
    const people = await People.read(read, [uuid]);
    if (!people.ok) return people;
    if (people.value.personOf(uuid) === undefined) {
      return err(UserErrors.NOT_FOUND.make({ uuid }));
    }
    const at = this.now();
    const zone = people.value.timeZoneOf(uuid);
    const zones = TimeZoneChoices.rows(at, zone);
    const school = TimeZoneChoices.school(this.schoolZone, at);
    return ok(
      zone === undefined
        ? { zones, school }
        : {
            zones,
            school,
            timeZone: zone,
            zoneLabel: TimeZoneChoices.labelOf(zone),
            zoneOffset: TimeZoneChoices.offsetOf(zone, at),
          },
    );
  }
}
