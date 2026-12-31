import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { RoundMarkEvents } from './round-mark.events';
import { RoundMarkState } from './round-mark.state';
import type {
  RoundNews,
  RoundReminder,
  RoundSequel,
  RoundTakenBack,
} from './round-mark.types';

export const RoundMarkArDef = AggregateDef.define({
  name: 'round-mark',
  label: 'Отметка о круге отзывов',
  description:
    'Что школа уже сказала о круге отзывов в polis: сообщили тем, о ком написали; напомнили не закончившим; что из случившегося после закрытия сказать утром. Одна запись на круг, без слов и без имён; сам круг — в polis.',
  state: RoundMarkState,
  events: RoundMarkEvents,
  errors: {},
});

/**
 * Отметка: держит правило «о круге сказано один раз» — и о закрытом, и о
 * последнем дне. События уходят одной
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

  /** О закрытом круге уже сказали. */
  get isTold(): boolean {
    return this.state.toldAt !== undefined;
  }

  /**
   * Сказать о закрытом круге: по событию на каждого, о ком написали, и на
   * каждого, кто не успел с «Готово»; говорить некому — только отметка. Уже
   * сказали — `unchanged`.
   */
  tell(
    { told, missed }: RoundNews,
    at: Timestamp,
  ): Result<'told' | 'unchanged', never> {
    if (this.isTold) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.toldAt = at;
      for (const each of told) {
        emit(RoundMarkEvents.told.make({ roundId: this.uuid, ...each }));
      }
      for (const each of missed) {
        emit(RoundMarkEvents.missed.make({ roundId: this.uuid, ...each }));
      }
      return ok('told');
    });
  }

  /**
   * Напомнить в последний день: по событию на каждого, кто не закончил.
   * Напоминали или о закрытом круге уже сказали — `unchanged`.
   */
  remind(
    people: readonly RoundReminder[],
    at: Timestamp,
  ): Result<'reminded' | 'unchanged', never> {
    const { remindedAt, toldAt } = this.state;
    if (remindedAt !== undefined || toldAt !== undefined) {
      return ok('unchanged');
    }
    return this.change(at, (draft, emit) => {
      draft.remindedAt = at;
      for (const each of people) {
        emit(RoundMarkEvents.lastDay.make({ roundId: this.uuid, ...each }));
      }
      return ok('reminded');
    });
  }

  /**
   * После закрытия исправили отзыв или дописали своё: запомнить, пока не скажет
   * `flush`. То же самое уже ждёт — второго не будет. О круге ещё не сказано — о
   * правке молчим: «Новый отзыв» придёт уже с новым текстом.
   */
  follow(
    sequels: readonly RoundSequel[],
    at: Timestamp,
  ): Result<'waiting' | 'unchanged', never> {
    const { toldAt, waiting = [] } = this.state;
    const fresh = sequels.filter(
      (each) =>
        (toldAt !== undefined || each.kind !== 'revised') &&
        !this.isWaiting(each),
    );
    if (fresh.length === 0) return ok('unchanged');
    return this.change(at, (draft) => {
      draft.waiting = [...waiting, ...fresh];
      return ok('waiting');
    });
  }

  /**
   * Отзыв или своё слово сняли раньше, чем о них сказали: сообщать больше не о чем.
   * О самом снятии не пишем.
   */
  unfollow(
    gone: RoundTakenBack,
    at: Timestamp,
  ): Result<'dropped' | 'unchanged', never> {
    const { waiting = [] } = this.state;
    // Своё слово у человека одно, а ждёт оно на каждого автора
    const left = waiting.filter((each) =>
      each.kind === 'revised'
        ? gone.kind !== 'revised' ||
          each.recipientId !== gone.recipientId ||
          each.authorId !== gone.authorId
        : gone.kind !== 'own_word' || each.personId !== gone.personId,
    );
    if (left.length === waiting.length) return ok('unchanged');
    return this.change(at, (draft) => {
      if (left.length > 0) draft.waiting = left;
      else delete draft.waiting;
      return ok('dropped');
    });
  }

  /** Сказать обо всём, что ждёт: по событию на каждое. Нечего — `unchanged`. */
  flush(at: Timestamp): Result<'told' | 'unchanged', never> {
    const { waiting } = this.state;
    if (waiting === undefined) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      delete draft.waiting;
      for (const each of waiting) {
        if (each.kind === 'revised') {
          const { kind: _, ...news } = each;
          emit(RoundMarkEvents.revised.make({ roundId: this.uuid, ...news }));
        } else {
          const { kind: _, ...news } = each;
          emit(RoundMarkEvents.ownWord.make({ roundId: this.uuid, ...news }));
        }
      }
      return ok('told');
    });
  }

  /** Ждёт ли уже такое же: круг у них общий, значит дело в людях. */
  private isWaiting(sequel: RoundSequel): boolean {
    const byOf = (each: RoundSequel) =>
      each.kind === 'revised' ? each.authorId : each.personId;
    return (this.state.waiting ?? []).some(
      (known) =>
        known.kind === sequel.kind &&
        known.recipientId === sequel.recipientId &&
        byOf(known) === byOf(sequel),
    );
  }
}
