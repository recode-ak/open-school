import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { RoundMarkEvents } from './round-mark.events';
import { RoundMarkState } from './round-mark.state';
import type { RoundTold } from './round-mark.types';

export const RoundMarkArDef = AggregateDef.define({
  name: 'round-mark',
  label: 'Отметка о круге отзывов',
  description:
    'Что школа уже сказала о круге отзывов в polis: сообщили тем, о ком написали; напомнили не закончившим. Одна запись на круг, без слов и без имён; сам круг — в polis.',
  state: RoundMarkState,
  events: RoundMarkEvents,
  errors: {},
});

/**
 * Отметка: держит правило «о круге сказано один раз». События уходят одной
 * записью с ней, поэтому повтор вести второго сообщения не даёт.
 *
 * @see ./round-mark.ar.test.ts
 */
export class RoundMarkAr extends Aggregate<typeof RoundMarkArDef> {
  private constructor(state: RoundMarkState) {
    super(RoundMarkArDef, state);
  }

  /** Отметка о круге, по которому ещё ничего не сказано. */
  static create(roundId: string, at: Timestamp): Result<RoundMarkAr, never> {
    return ok(new RoundMarkAr(RoundMarkAr.newState(roundId, at)));
  }

  /** Восстановление из хранилища — запись разобрана `RoundMarkArDef.state`. */
  static restore(snapshot: RoundMarkState): RoundMarkAr {
    return new RoundMarkAr(snapshot);
  }

  /**
   * Сказать о закрытом круге: по событию на каждого, о ком написали; не написали
   * ни о ком — только отметка. Уже сказали — `unchanged`.
   */
  tell(
    told: readonly RoundTold[],
    at: Timestamp,
  ): Result<'told' | 'unchanged', never> {
    if (this.state.toldAt !== undefined) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.toldAt = at;
      for (const each of told) {
        emit(RoundMarkEvents.told.make({ roundId: this.uuid, ...each }));
      }
      return ok('told');
    });
  }
}
