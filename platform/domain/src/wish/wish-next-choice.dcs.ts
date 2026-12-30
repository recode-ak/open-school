import { ok, type RejectOf, type Result, type Timestamp } from 'dmg-core';
import { WishAr, type WishArDef } from './wish/wish.ar';
import type { NextChoice, NextModulePlace } from './wish-next-choice.types';
import { WishSelectionDqs } from './wish-selection.dqs';

/**
 * Желание по выбору «что дальше» выпускника. Цель: «дальше» — следующий
 * модуль курса, «повторить» — модуль потока, если он есть в опубликованном
 * курсе (иначе приглашения не будет); место знает модуль курсов:
 * `needsPlace()` → ответ в `apply`. «Не решил» — цели нет. Желания, созданные
 * прошлым выбором после этого же потока, с другой целью отменяются; желание
 * на цель создаётся, если активного на неё ещё нет — выраженное самим или
 * тем же выбором не дублируется. Повтор уже применённого выбора ничего не
 * меняет, даже если его желание человек успел отменить. Желания, выраженные
 * самим, и выбор после других потоков не меняются. Новое желание выражено в
 * момент выбора, а не когда дошла весть: `WishFulfillmentDcs` сравнивает этот
 * момент с зачислением.
 */
export class WishNextChoiceDcs {
  constructor(
    private readonly choice: NextChoice,
    private readonly wishes: readonly WishAr[],
  ) {}

  /** Нужен ли ответ модуля курсов: «дальше» и «повторить» — цель зависит от места модуля. */
  needsPlace(): boolean {
    return this.choice.preference !== 'undecided';
  }

  /**
   * Изменённые и новые желания — их регистрирует вызывающий. `place` — ответ
   * модуля курсов при `needsPlace()`, `uuid` — id нового желания, один на
   * повторы выбора: по нему видно, что выбор уже применён; `at` — момент
   * отмены прежних.
   */
  apply(
    place: NextModulePlace,
    uuid: string,
    at: Timestamp,
  ): Result<readonly WishAr[], RejectOf<typeof WishArDef, 'cancel'>> {
    const { userId, streamId } = this.choice;
    if (this.wishes.some((wish) => wish.uuid === uuid)) return ok([]);
    const target = this.targetOf(place);
    const changed: WishAr[] = [];
    for (const wish of this.wishes) {
      if (!wish.isChosenAfter(streamId) || !wish.isActive()) continue;
      if (target !== undefined && wish.isFor(target)) continue;
      const cancelled = wish.cancel(at);
      if (!cancelled.ok) return cancelled;
      changed.push(wish);
    }
    if (target === undefined) return ok(changed);
    if (new WishSelectionDqs(this.wishes).current(userId, target)) {
      return ok(changed);
    }
    const created = WishAr.createForModule(
      {
        uuid,
        userId,
        moduleId: target.moduleId,
        chosenAfterStreamId: streamId,
      },
      this.choice.at,
    );
    if (!created.ok) return created;
    return ok([...changed, created.value]);
  }

  /**
   * Цель выбора: модуль желания. Нет цели — «не решил», модуль вне
   * опубликованных курсов (`place` пуст), «дальше» после последнего модуля.
   */
  private targetOf(
    place: NextModulePlace,
  ): { readonly kind: 'module'; readonly moduleId: string } | undefined {
    const { preference, moduleId } = this.choice;
    if (preference === 'undecided' || place === undefined) return undefined;
    if (preference === 'wants_repeat') return { kind: 'module', moduleId };
    if (place.nextModuleId === undefined) return undefined;
    return { kind: 'module', moduleId: place.nextModuleId };
  }
}
