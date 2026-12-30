import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  CourseRoundDqs,
  SettleCourseWishErDef,
  type WishModuleDef,
} from '@o-scl/domain/wish';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';
import { CourseWishSettlement } from '../course-wish-settlement';

type Def = typeof SettleCourseWishErDef;

/**
 * Весть polis «круг закрыт» → желание. Весть бывает повторной и о чужих кругах:
 * круг перечитывается, а решённое желание его уже не ждёт. Пропущенную весть
 * догоняет `syncCourseRounds`.
 *
 * @see ./settle-course-wish.er.test.ts
 */
export class SettleCourseWishEr extends ReactionFromDef<Def, WishDeps> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(SettleCourseWishErDef, deps, module);
  }

  /** «Готово» и «Прервать» решают желание сами: весть — после них. */
  override handleUnclaimed(event: ReactionEnvelopeOf<Def>) {
    return this.resolve.taskTurns.run(COURSE_ROUND_TURN, () =>
      super.handleUnclaimed(event),
    );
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
    const outcome = new CourseRoundDqs(round.value).outcome();
    if (!outcome) return ok();
    const settlement = new CourseWishSettlement(this.resolve.wishes);
    return settlement.settle(outcome, this.now(), uow);
  }
}
