import { RoundMarkAr, type RoundSequel } from '@o-scl/domain/peer-review';
import { ok, type Result, type Timestamp } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { PeerReviewDeps } from '../peer-review.module';
import type { SequelRound } from './round-sequels.types';

type When = { readonly at: Timestamp; readonly uow: UnitOfWork };
type Port = Pick<PeerReviewDeps, 'roundMarks' | 'expiryHours'>;

/**
 * Сообщить о том, что случилось с кругом после закрытия: исправили отзыв или
 * дописали своё. Днём — сразу, ночью — в отметку, утром скажет `tellNightRounds`.
 * Круг ещё идёт — молчит: отзывов никто не видел.
 *
 * @see ./uc/revise-review.uc.test.ts
 * @see ./uc/say-own-review-word.uc.test.ts
 */
export class RoundSequels {
  constructor(private readonly port: Port) {}

  async tell(
    { round, isOwn }: SequelRound,
    sequels: readonly RoundSequel[],
    { at, uow }: When,
  ): Promise<Result<void, never>> {
    const { roundMarks, expiryHours } = this.port;
    if (!round.closed) return ok();
    const known = await roundMarks.findById(round.roundId);
    const mark = known ? ok(known) : RoundMarkAr.create(round.roundId, at);
    if (!mark.ok) return mark;
    // Перенесённый: люди о нём знают, и «Новый отзыв» школа о нём не пошлёт
    if (!isOwn) mark.value.tell({ told: [], missed: [] }, at);
    const followed = mark.value.follow(sequels, at);
    if (!followed.ok || followed.value === 'unchanged') return ok();
    if (expiryHours.has(at)) mark.value.flush(at);
    uow.register(mark.value, roundMarks);
    return ok();
  }

  /** Отзыв сняли: о его правке, что ждала утра, уже не говорим. */
  async silence(
    roundId: string,
    review: { readonly recipientId: string; readonly authorId: string },
    { at, uow }: When,
  ): Promise<Result<void, never>> {
    const { roundMarks } = this.port;
    const mark = await roundMarks.findById(roundId);
    const dropped = mark?.unfollow(review, at);
    if (!mark || !dropped?.ok || dropped.value === 'unchanged') return ok();
    uow.register(mark, roundMarks);
    return ok();
  }
}
