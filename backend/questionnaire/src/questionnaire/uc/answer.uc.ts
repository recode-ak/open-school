import {
  AppTaskCloser,
  AppTaskDiff,
  CloseAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  AnswerUcDef,
  type QuestionnaireAr,
  QuestionnaireCompleteTask,
  QuestionnaireErrors,
  type QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type {
  QuestionnaireDeps,
  QuestionnaireUser,
} from '../../questionnaire.module';

/** Загруженное — контекст Policy `isRespondent`. */
type Loaded = { readonly questionnaire: QuestionnaireAr };

type Input = ParsedInputOf<typeof AnswerUcDef>;

/** `answer`: ответ на текущий вопрос по его коду; исход решает агрегат. */
export class AnswerUc extends UseCaseFromDef<
  typeof AnswerUcDef,
  QuestionnaireDeps,
  Loaded,
  QuestionnaireUser
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(AnswerUcDef, deps, module);
  }

  override handle(
    input: unknown,
    caller: Caller<QuestionnaireUser>,
    trace: Trace,
  ) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ questionnaireId }: Input) {
    const questionnaire =
      await this.resolve.questionnaires.findById(questionnaireId);
    return questionnaire
      ? ok({ questionnaire })
      : QuestionnaireErrors.NOT_FOUND.err({ questionnaireId });
  }

  protected async execute(
    { questionCode, answer }: Input,
    { questionnaire }: Loaded,
    uow: UnitOfWork,
    caller: Caller<QuestionnaireUser>,
    trace: Trace,
  ) {
    const rule = new QuestionnaireCompleteTask(this.resolve.schoolPolisId);
    const before = rule.waiting(questionnaire);
    const answered = questionnaire.answer(this.now(), { questionCode, answer });
    if (!answered.ok) return answered;
    const diff = new AppTaskDiff(before, rule.waiting(questionnaire));
    const closed = await new AppTaskCloser({
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).close(diff.closing('done'));
    if (!closed.ok) return closed;
    uow.register(questionnaire, this.resolve.questionnaires);
    return ok({});
  }
}
