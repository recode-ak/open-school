import {
  PeerReviewModuleDef,
  RoundMarkAr,
  type RoundSequel,
  type RoundTakenBack,
} from '@o-scl/domain/peer-review';
import { type DomainError, ok, type Result } from 'dmg-core';
import { type Trace, UnitOfWork } from 'dmg-core/app';
import type { PeerReviewDeps } from '../peer-review.module';
import { RoundMarkTurns } from './round-mark-turns';
import type { SequelRound } from './round-sequels.types';

type Port = Pick<
  PeerReviewDeps,
  'app' | 'taskTurns' | 'roundMarks' | 'expiryHours'
>;

/**
 * Сообщить о том, что случилось с кругом после закрытия: исправили отзыв или
 * дописали своё. Днём — сразу, ночью — в отметку, утром скажет `tellNightRounds`.
 * Круг ещё идёт — молчит: отзывов никто не видел.
 *
 * Зовут после записи в polis, поэтому своего отказа нет: отметка не записалась —
 * слово всё равно стоит, и человеку говорят правду, а о пропавшем сообщении —
 * строка в журнале. Ради этого же отметку пишет своя `UnitOfWork`, не операции.
 *
 * @see ./uc/revise-review.uc.test.ts
 * @see ./uc/say-own-review-word.uc.test.ts
 */
export class RoundSequels {
  constructor(
    private readonly port: Port,
    private readonly trace: Trace,
  ) {}

  async tell(
    { round, isOwn }: SequelRound,
    sequels: readonly RoundSequel[],
  ): Promise<void> {
    const { roundMarks, expiryHours, app } = this.port;
    if (!round.closed) return;
    await this.write(round.roundId, async (uow) => {
      const at = app.clock();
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
    });
  }

  /** Отзыв или своё слово сняли: о том, что ждало утра, уже не говорим. */
  async silence(roundId: string, gone: RoundTakenBack): Promise<void> {
    const { roundMarks, app } = this.port;
    await this.write(roundId, async (uow) => {
      const mark = await roundMarks.findById(roundId);
      const dropped = mark?.unfollow(gone, app.clock());
      if (!mark || !dropped?.ok || dropped.value === 'unchanged') return ok();
      uow.register(mark, roundMarks);
      return ok();
    });
  }

  private async write(
    roundId: string,
    task: (uow: UnitOfWork) => Promise<Result<void, DomainError>>,
  ): Promise<void> {
    const { app, taskTurns } = this.port;
    const { outbox, clock, logger } = app;
    const uow = new UnitOfWork({
      ...{ outbox, clock, trace: this.trace, module: PeerReviewModuleDef },
    });
    const lost = (reason: string) =>
      logger.warn(
        'RoundSequels',
        'в polis записано, а отметка о круге — нет: сообщение не уйдёт или уйдёт лишнее',
        { roundId, reason },
      );
    try {
      const res = await new RoundMarkTurns(taskTurns).take(uow, () =>
        task(uow),
      );
      if (!res.ok) lost(res.error.code);
    } catch (error) {
      lost(error instanceof Error ? error.message : String(error));
    }
  }
}
