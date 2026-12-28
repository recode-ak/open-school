import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ALUMNI_REVIEW_BATCH } from '../../alumni-review.const';
import { GroupParticipantPolicy } from '../../group-participant/group-participant.policy';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentRules } from '../student.rules';

/**
 * «Оставить выбранных» при пересмотре выпускников: у каждой
 * записи-выпускника человека — решение `kept`, события нет. Основание не
 * истекает: срок пересмотра считается от момента решения, поэтому через срок
 * бот спросит снова. Записей-выпускников нет — тишина, не ошибка.
 */
export const KeepAlumniUcDef = UseCaseDef.define({
  name: 'keepAlumni',
  label: 'Оставить выпускников в группе',
  description:
    'Организатор школы оставляет выбранных выпускников в группе студентов; срок следующего пересмотра считается от этого решения.',
  type: 'command',
  visible: true,
  aggregate: StudentArDef,
  callers: ['user'],
  policy: GroupParticipantPolicy.rules.canDecide,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    userIds: v.pipe(
      v.array(F.uuid('выпускника')),
      v.minLength(1, 'Выбери хотя бы одного выпускника'),
      v.maxLength(
        ALUMNI_REVIEW_BATCH,
        `Не более ${ALUMNI_REVIEW_BATCH} выпускников за раз`,
      ),
      v.description('Выпускники, которые остаются в группе'),
    ),
  }),
  output: v.object({}),
  errors: [StudentErrors.POLIS_PENDING],
});
