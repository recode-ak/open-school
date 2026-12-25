import {
  OpenQuestionnaireTaskErDef,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireCompleteTask,
  type QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire';
import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { QuestionnaireDeps } from '../../questionnaire.module';

type Def = typeof OpenQuestionnaireTaskErDef;

/**
 * Обычная анкета запущена — задача «Завершить анкету» её респонденту:
 * `openTasks` с конвертом задачи `QuestionnaireCompleteTask` (ключ-анкета,
 * `refs` для карточки, респондент) — тем же, что у сверки. Тихо: анкету
 * начал сам респондент — о своём действии «Новая задача» не нужно. Likert-анкета
 * задачей не становится. Отказ модуля задач — ответ реакции (лог); пропущенную
 * задачу чинит сверка `syncQuestionnaireTasks`.
 */
export class OpenQuestionnaireTaskEr extends ReactionFromDef<
  Def,
  QuestionnaireDeps
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(OpenQuestionnaireTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    if (event.payload.kind !== 'standard') return ok();
    const res = await this.call(
      OpenTasksUcDef,
      {
        kind: QUESTIONNAIRE_TASK_KINDS.complete,
        ...QuestionnaireCompleteTask.of(event.payload),
        quiet: true,
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
