import {
  type PeerReviewModuleDef,
  RoundMarkAr,
  TellRoundErDef,
  ToldInRoundDqs,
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

type Def = typeof TellRoundErDef;

/**
 * Весть polis «круг закрыт» → события «о человеке сказали», один раз. Весть
 * бывает повторной, и о чужих кругах тоже: круг перечитывается, сказанное держит
 * отметка. Вести об одном круге шина разбирает по очереди. Polis молчит — отказ
 * наружу: читатель шины пробует трижды за несколько секунд и пропускает весть.
 * Другой отказ, и `ROUND_NOT_FOUND` тоже, пропускает сразу. Пропущенное школа
 * пока не догоняет: сверки закрытых кругов ещё нет.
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
    const round = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    if (!round.ok) return round;
    const view = new ToldInRoundDqs(round.value);
    if (!view.isReview() || !view.isClosed()) return ok();

    const { roundMarks } = this.resolve;
    const at = this.now();
    const known = await roundMarks.findById(roundId);
    const mark = known ? ok(known) : RoundMarkAr.create(roundId, at);
    if (!mark.ok) return mark;
    const told = mark.value.tell(view.told(), at);
    if (!told.ok) return told;
    if (told.value === 'told') uow.register(mark.value, roundMarks);
    return ok();
  }
}
