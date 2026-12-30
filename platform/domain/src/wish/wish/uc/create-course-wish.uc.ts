import { GetCourseEnrollmentUcDef } from '@o-scl/domain/course/contract';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import {
  GetRoundUcDef,
  ListRoundProgressUcDef,
  OpenRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { WishArDef } from '../wish.ar';
import { WishErrors } from '../wish.errors';
import { WishRules } from '../wish.rules';
import { WishCourseTargetVo } from '../wish.state';

/**
 * Желание пройти курс — за вызывающего (`userId` — из субъекта, не из
 * входа), поэтому `allowAll` (см. `WishPolicy`). Порядок отказов — как
 * у legacy: сначала курс (`courseEnrollable`), затем дубль (`unique`).
 * У курса с вопросами сначала открывается круг анкеты в polis, потом пишется
 * желание, которое её ждёт. Круг не открылся — желания нет.
 */
export const CreateCourseWishUcDef = UseCaseDef.define({
  name: 'createCourseWish',
  label: 'Выразить желание пройти курс',
  description:
    'Фиксирует желание пользователя пройти курс: сразу или после анкеты, если у курса она есть. Анкета открывается в polis; не открылась — желание не записано, повтор безвреден.',
  type: 'command',
  aggregate: WishArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  rules: [WishRules.rules.courseEnrollable, WishRules.rules.unique],
  calls: [
    GetCourseEnrollmentUcDef,
    ListRoundProgressUcDef,
    OpenRoundUcDef,
    GetRoundUcDef,
  ],
  input: v.object({ courseId: WishCourseTargetVo.entries.courseId }),
  output: v.object({
    outcome: F.picklist(
      ['instant', 'questionnaire'],
      'Исход: желание зафиксировано сразу или начата анкета',
    ),
    questionnaireId: v.optional(
      v.pipe(
        F.uuid('анкеты'),
        v.description('Начатая анкета; нет — желание зафиксировано сразу'),
      ),
    ),
  }),
  errors: [
    WishErrors.COURSE_NOT_FOUND,
    WishErrors.ALREADY_EXISTS,
    PolisErrors.NOT_FOUND,
    PolisErrors.CLOSED,
    RoundErrors.ID_TAKEN,
    RoundErrors.NOT_FOUND,
  ],
});
