import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { WishArDef } from '../wish.ar';
import { WishEvents } from '../wish.events';

/**
 * «Готово» в анкете курса. Право проверяет polis: чужая строка для него —
 * `ANSWER_NOT_ASKED`, поэтому здесь `allowAll`. Круг кончает polis, желание
 * закрепляет школа; не успела — закрепит весть о круге или повтор.
 */
export const FinishCourseQuestionnaireUcDef = UseCaseDef.define({
  name: 'finishCourseQuestionnaire',
  label: 'Закончить анкету курса',
  description:
    'Заканчивает анкету в polis и подтверждает ждущее её желание. Обязательный вопрос не отвечен — отказ, ничего не записано. Повтор безвреден.',
  type: 'command',
  aggregate: WishArDef,
  callers: ['user'],
  // Пока `false`: экраны ещё ходят в `questionnaire`, а видимой операции нужен экран
  visible: false,
  policy: allowAll,
  calls: [GetMyAnswerUcDef, FinishAnswerUcDef],
  input: v.object({ questionnaireId: F.uuid('анкеты') }),
  output: v.object({}),
  errors: [AnswerErrors.NOT_ASKED, AnswerErrors.NOT_WHOLE, RoundErrors.CLOSED],
  emits: [WishEvents.confirmed],
});
