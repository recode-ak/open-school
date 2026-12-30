import {
  AnswerErrors,
  CloseRoundUcDef,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { WishArDef } from '../wish.ar';
import { WishErrors } from '../wish.errors';

/**
 * «Прервать» анкету курса. Круг закрывает приложение, а не человек, и polis его
 * права не спросит: что анкета своя, проверяет чтение `getMyAnswer` до закрытия.
 */
export const AbandonCourseQuestionnaireUcDef = UseCaseDef.define({
  name: 'abandonCourseQuestionnaire',
  label: 'Прервать анкету курса',
  description:
    'Закрывает круг анкеты в polis и снимает ждущее её желание. Анкета уже закончена — отказ. Повтор на прерванной безвреден.',
  type: 'command',
  aggregate: WishArDef,
  callers: ['user'],
  // Пока `false`: экраны ещё ходят в `questionnaire`, а видимой операции нужен экран
  visible: false,
  policy: allowAll,
  calls: [GetMyAnswerUcDef, CloseRoundUcDef],
  input: v.object({ questionnaireId: F.uuid('анкеты') }),
  output: v.object({}),
  errors: [
    AnswerErrors.NOT_ASKED,
    RoundErrors.NOT_FOUND,
    WishErrors.NOT_ABANDONABLE,
  ],
});
