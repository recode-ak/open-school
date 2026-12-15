import {
  CourseAnswersDqs,
  GetCourseAnswersUcDef,
  type QuestionnaireAr,
  type QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire';
import { ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type {
  QuestionnaireDeps,
  QuestionnaireUser,
} from '../../questionnaire.module';

/** Загруженное: завершённые обычные анкеты респондента. */
type Loaded = { readonly completed: readonly QuestionnaireAr[] };

type Input = ParsedInputOf<typeof GetCourseAnswersUcDef>;

/**
 * `getCourseAnswers`: ответы поздней завершённой обычной анкеты одного из
 * курсов (`CourseAnswersDqs`); начатая, прерванная и Лайкерт не подходят.
 */
export class GetCourseAnswersUc extends UseCaseFromDef<
  typeof GetCourseAnswersUcDef,
  QuestionnaireDeps,
  Loaded,
  QuestionnaireUser
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(GetCourseAnswersUcDef, deps, module);
  }

  protected async load({ respondentId }: Input) {
    const completed = await this.resolve.questionnaires.findByRespondent(
      respondentId,
      { status: 'completed', kind: 'standard' },
    );
    return ok({ completed });
  }

  protected async execute({ courseIds }: Input, { completed }: Loaded) {
    const questionnaire = new CourseAnswersDqs(completed).latest(courseIds);
    return ok(questionnaire === undefined ? {} : { questionnaire });
  }
}
