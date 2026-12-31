import {
  OwnRounds,
  type PeerReviewModuleDef,
  TellRoundErDef,
} from '@o-scl/domain/peer-review';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundMarkTurns } from '../round-mark-turns';
import { RoundTelling } from '../round-telling';

type Def = typeof TellRoundErDef;

/**
 * Весть polis «круг закрыт» → события «о человеке сказали», один раз; ночью —
 * только отметка (`RoundTelling`). Весть бывает повторной, и о чужих кругах тоже:
 * круг перечитывается, сказанное держит отметка. Вести об одном круге шина разбирает по очереди. Polis молчит — отказ
 * наружу: читатель шины пробует трижды за несколько секунд и пропускает весть.
 * Другой отказ, и `ROUND_NOT_FOUND` тоже, пропускает сразу. О пропущенном скажет
 * сверка — `TellMissedRoundsJob`.
 *
 * @see ./tell-round.er.test.ts
 */
export class TellRoundEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(TellRoundErDef, deps, module);
  }

  protected async react(
    { payload }: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { app, roundId } = payload;
    if (app !== SCHOOL_APP) return ok();
    const { roundMarks, expiryHours, roundsMovedAt, taskTurns } = this.resolve;
    const telling = new RoundTelling({
      ...{ marks: roundMarks, hours: expiryHours },
      turns: new RoundMarkTurns(taskTurns),
      rounds: new OwnRounds(await roundsMovedAt()),
      now: () => this.now(),
      getRound: (input) => this.call(GetRoundUcDef, input, caller, trace),
    });
    const res = await telling.tell(roundId, uow);
    return res.ok ? ok() : res;
  }
}
