import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { WishArDef } from '../wish.ar';
import { WishCourseTargetVo } from '../wish.state';

/** Своя открытая анкета курса: чья — из субъекта, не из входа, поэтому `allowAll`. */
export const GetOpenCourseQuestionnaireUcDef = UseCaseDef.define({
  name: 'getOpenCourseQuestionnaire',
  label: 'Моя открытая анкета курса',
  description:
    'Анкета курса, которую человек начал и не закончил, и сколько в ней осталось. Находит и перенесённую в polis.',
  type: 'query',
  aggregate: WishArDef,
  callers: ['user'],
  // Пока `false`: экраны ещё ходят в `questionnaire`, а видимой операции нужен экран
  visible: false,
  policy: allowAll,
  calls: [ListRoundProgressUcDef],
  input: v.object({ courseId: WishCourseTargetVo.entries.courseId }),
  output: v.object({
    questionnaire: v.pipe(
      v.optional(
        v.object({
          questionnaireId: F.uuid('анкеты'),
          left: F.int('Сколько вопросов ещё не отвечено'),
        }),
      ),
      v.description('Открытая анкета; нет — открытой анкеты у человека нет'),
    ),
  }),
  errors: [],
});
