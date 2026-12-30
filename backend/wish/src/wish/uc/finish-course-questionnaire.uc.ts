import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  CourseRoundDqs,
  type CourseRoundRef,
  FinishCourseQuestionnaireUcDef,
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

type Input = ParsedInputOf<typeof FinishCourseQuestionnaireUcDef>;
type Fetched = { readonly round: CourseRoundRef };

/**
 * «Готово»: сначала polis, потом желание. Не записалось желание — его закрепит
 * весть о круге, сверка или повтор: polis отвечает на него тем же.
 *
 * @see ./finish-course-questionnaire.uc.test.ts
 */
export class FinishCourseQuestionnaireUc extends UseCaseFromDef<
  typeof FinishCourseQuestionnaireUcDef,
  WishDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(FinishCourseQuestionnaireUcDef, deps, module);
  }

  /** Весть об этом же круге приходит, пока «Готово» ещё пишет: ей — после. */
  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run(COURSE_ROUND_TURN, () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load() {
    return ok({});
  }

  /** Круг строки; чужую polis не отдаст, а круг не о желании — не наш. */
  protected override async fetch(
    { questionnaireId: askedId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const mine = await this.call(GetMyAnswerUcDef, { askedId }, caller, trace);
    if (!mine.ok) return mine;
    const round = new CourseRoundDqs(mine.value.round);
    if (!round.isCourseWish()) return AnswerErrors.NOT_ASKED.err();
    return ok({ round: round.refOf(this.subject(caller).uuid) });
  }

  protected async execute(
    { questionnaireId: askedId }: Input,
    { round }: Fetched,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const done = await this.call(FinishAnswerUcDef, { askedId }, caller, trace);
    if (!done.ok) return done;
    const settled = await new CourseWishSettlement(this.resolve.wishes).settle(
      { ...round, end: 'finished' },
      this.now(),
      uow,
    );
    return settled.ok ? ok({}) : settled;
  }
}
