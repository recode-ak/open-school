import { GetModulePlaceUcDef } from '@o-scl/domain/course/contract';
import {
  type NextModulePlace,
  WishFromNextChoiceErDef,
  type WishModuleDef,
  WishNextChoiceDcs,
} from '@o-scl/domain/wish';
import { type CoreError, ok, type Result, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';

type Def = typeof WishFromNextChoiceErDef;

/**
 * Желание по выбору «что дальше»: какие желания создать или отменить, решает
 * `WishNextChoiceDcs`; реакция загружает желания человека, спрашивает модуль
 * курсов о месте модуля потока (для «дальше» и «повторить», `needsPlace()`) и
 * регистрирует изменённые.
 * Повтор события находит желание выбора на месте — записи нет. id нового
 * желания — `eventId`: у повторов он тот же, и отменённое после первой попытки
 * желание не возвращается.
 */
export class WishFromNextChoiceEr extends ReactionFromDef<Def, WishDeps> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(WishFromNextChoiceErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { userId, streamId, moduleId, preference } = event.payload;
    const { wishes } = this.resolve;
    const choice = new WishNextChoiceDcs(
      { userId, streamId, moduleId, preference, at: event.occurredAt },
      await wishes.findByUser(userId),
    );
    const place = choice.needsPlace()
      ? await this.place(moduleId, caller, trace)
      : ok(undefined);
    if (!place.ok) return place;
    const changed = choice.apply(place.value, event.eventId, this.now());
    if (!changed.ok) return changed;
    for (const wish of changed.value) uow.register(wish, wishes);
    return ok();
  }

  /** Место модуля в курсе: следующий модуль для «дальше», наличие в курсе — для «повторить». */
  private async place(
    moduleId: string,
    caller: SystemCaller,
    trace: Trace,
  ): Promise<Result<NextModulePlace, CoreError>> {
    return this.call(GetModulePlaceUcDef, { moduleId }, caller, trace);
  }
}
