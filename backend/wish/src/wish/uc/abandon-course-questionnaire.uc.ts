import {
  AnswerErrors,
  CloseRoundUcDef,
  GetMyAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  COURSE_ROUND_CLOSE_REASON,
  COURSE_ROUND_TURN,
  CourseRoundDqs,
  WishErrors,
  type WishModuleDef,
} from '@o-scl/domain/wish';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';
import { CourseWishSettlement } from '../course-wish-settlement';

type Input = ParsedInputOf<typeof AbandonCourseQuestionnaireUcDef>;
type Fetched = { readonly round: CourseRoundDqs };

/**
 * «Прервать»: сначала круг в polis, потом желание. Круг уже прерван, а желание
 * ждёт — прошлый раз не записался: повтор его снимает.
 *
 * @see ./abandon-course-questionnaire.uc.test.ts
 */
export class AbandonCourseQuestionnaireUc extends UseCaseFromDef<
  typeof AbandonCourseQuestionnaireUcDef,
  WishDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(AbandonCourseQuestionnaireUcDef, deps, module);
  }

  /** Весть об этом же круге приходит, пока «Прервать» ещё пишет: ей — после. */
  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run(COURSE_ROUND_TURN, () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load() {
    return ok({});
  }

  protected override async fetch(
    { questionnaireId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const round = await this.mine(questionnaireId, caller, trace);
    return round.ok ? ok({ round: round.value }) : round;
  }

  protected async execute(
    { questionnaireId }: Input,
    { round }: Fetched,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const ref = round.refOf(this.subject(caller).uuid);
    let end = round.end();
    if (!round.isClosed()) {
      const { roundId } = ref;
      const reason = COURSE_ROUND_CLOSE_REASON.abandoned;
      const res = await this.call(
        CloseRoundUcDef,
        { roundId, reason },
        caller,
        trace,
      );
      if (!res.ok) return res;
      end = 'abandoned';
      if (!res.value.closed) {
        // Кончился между чтением и закрытием: чем — знает polis
        const now = await this.mine(questionnaireId, caller, trace);
        if (!now.ok) return now;
        end = now.value.end();
      }
    }
    if (end !== 'abandoned') return WishErrors.NOT_ABANDONABLE.err();
    const settled = await new CourseWishSettlement(this.resolve.wishes).settle(
      { ...ref, end },
      this.now(),
      uow,
    );
    return settled.ok ? ok({}) : settled;
  }

  /** Круг строки; чужую polis не отдаст, а круг не о желании — не наш. */
  private async mine(
    askedId: string,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const mine = await this.call(GetMyAnswerUcDef, { askedId }, caller, trace);
    if (!mine.ok) return mine;
    const round = new CourseRoundDqs(mine.value.round);
    return round.isCourseWish() ? ok(round) : AnswerErrors.NOT_ASKED.err();
  }
}
