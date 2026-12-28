import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ALUMNI_REVIEW_BATCH } from '../../alumni-review.const';
import { GroupParticipantPolicy } from '../../group-participant/group-participant.policy';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentRules } from '../student.rules';

/**
 * «Убрать выбранных» при пересмотре выпускников. Решает
 * организатор: «пора ли» команда не проверяет. У каждой записи-выпускника
 * человека — решение `removed` и событие `alumniRemoved` (по нему — исключение
 * из группы); записей-выпускников нет — тишина, не ошибка: повтор нажатия и
 * ошибка «уже решено» другому организатору не нужны.
 */
export const DismissAlumniUcDef = UseCaseDef.define({
  name: 'dismissAlumni',
  label: 'Убрать выпускников из группы',
  description:
    'Организатор школы убирает выбранных выпускников из группы студентов: основание выпускника снимается навсегда, окончательное решение — у записи.',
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
      v.description('Выпускники, которых убираем из группы'),
    ),
  }),
  output: v.object({}),
  errors: [StudentErrors.POLIS_PENDING],
  emits: [StudentEvents.alumniRemoved],
});
