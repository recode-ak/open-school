import {
  CloseQuestionnaireTaskErDef,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireEvents,
  type QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { QuestionnaireDeps } from '../../questionnaire.module';

type Def = typeof CloseQuestionnaireTaskErDef;

/**
 * Анкета завершена или прервана — задача «Завершить анкету» уходит:
 * `closeTasks` по анкете, завершённая — «решено», прерванная по любой
 * причине — «отменено». Вид анкеты не проверяем: у likert-анкеты задачи нет,
 * а закрытие без открытых задач ничего не пишет. Отказ модуля задач — ответ
 * реакции (лог), задачу закроет сверка.
 */
export class CloseQuestionnaireTaskEr extends ReactionFromDef<
  Def,
  QuestionnaireDeps
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(CloseQuestionnaireTaskErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const res = await this.call(
      CloseTasksUcDef,
      {
        kind: QUESTIONNAIRE_TASK_KINDS.complete,
        key: event.payload.questionnaireId,
        outcome:
          event.name === QuestionnaireEvents.completed.name
            ? 'done'
            : 'cancelled',
      },
      caller,
      trace,
    );
    return res.ok ? ok() : res;
  }
}
