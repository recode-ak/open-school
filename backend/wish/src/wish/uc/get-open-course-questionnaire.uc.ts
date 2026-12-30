import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetOpenCourseQuestionnaireUcDef,
  type OpenCourseRound,
  OpenCourseRoundsDqs,
  type WishModuleDef,
} from '@o-scl/domain/wish';
import { type Caller, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, type Trace, UseCaseFromDef } from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';

type Input = ParsedInputOf<typeof GetOpenCourseQuestionnaireUcDef>;
type Fetched = { readonly mine: OpenCourseRound | undefined };

/** @see ./get-open-course-questionnaire.uc.test.ts */
export class GetOpenCourseQuestionnaireUc extends UseCaseFromDef<
  typeof GetOpenCourseQuestionnaireUcDef,
  WishDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(GetOpenCourseQuestionnaireUcDef, deps, module);
  }

  protected async load() {
    return ok({});
  }

  protected override async fetch(
    { courseId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const progress = await this.call(ListRoundProgressUcDef, {}, caller, trace);
    if (!progress.ok) return progress;
    const rounds = new OpenCourseRoundsDqs(progress.value.items);
    return ok({ mine: rounds.of(this.subject(caller).uuid, courseId) });
  }

  protected async execute(_: Input, { mine }: Fetched) {
    if (!mine) return ok({});
    const { askedId: questionnaireId, left } = mine;
    return ok({ questionnaire: { questionnaireId, left } });
  }
}
