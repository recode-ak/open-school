import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  QuestionnaireAr,
  QuestionnaireCompleteTask,
  type QuestionnaireModuleDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire';
import { type Caller, CoreErrors, ok } from 'dmg-core';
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

type Input = ParsedInputOf<typeof StartQuestionnaireUcDef>;

/**
 * `startQuestionnaire`: анкета создаётся сразу в работе за субъекта вызова —
 * владелец анкеты (`wish`) передаёт пул и свои данные. Сначала дело в polis,
 * потом анкета: он молчит — не начата. Тихо: человек начал её сам.
 */
export class StartQuestionnaireUc extends UseCaseFromDef<
  typeof StartQuestionnaireUcDef,
  QuestionnaireDeps,
  undefined,
  QuestionnaireUser
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(StartQuestionnaireUcDef, deps, module);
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

  protected async load() {
    return ok(undefined);
  }

  protected async execute(
    { pool, ownerInfo }: Input,
    _: undefined,
    uow: UnitOfWork,
    caller: Caller<QuestionnaireUser>,
    trace: Trace,
  ) {
    const created = QuestionnaireAr.createStandard(
      {
        uuid: crypto.randomUUID(),
        respondentId: this.subject(caller).uuid,
        pool,
        ownerInfo,
      },
      this.now(),
    );
    if (!created.ok) return created;
    const { app, schoolPolisId } = this.resolve;
    const rule = new QuestionnaireCompleteTask(schoolPolisId);
    for (const task of rule.waiting(created.value)) {
      const quietly = { ...task, quiet: true as const };
      const res = await this.call(OpenAppTaskUcDef, quietly, caller, trace);
      if (res.ok) continue;
      const { code } = res.error;
      if (code === CoreErrors.SERVICE_UNAVAILABLE.code) {
        return CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });
      }
      const text = `polis не взял дело «${task.text}»: ${code}`;
      app.logger.error(this.def.name, text, { error: res.error });
      return CoreErrors.SERVER_INTERNAL.err();
    }
    uow.register(created.value, this.resolve.questionnaires);
    return ok({ questionnaireId: created.value.uuid });
  }
}
