import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';

/** Предел длины причины отказа — после обрезки краёв. */
const DECLINE_REASON_MAX_LENGTH = 500;

/**
 * Причина отказа: края обрезаются, пустая — ошибка входа. Смысл и описание
 * стоят до преобразования: JSON Schema обрывается на первом `transform`.
 */
const DeclineReasonVo = v.pipe(
  F.meaning(v.string(), {
    label: 'Причина отказа',
    hint: 'Её увидит человек, подавший заявку',
  }),
  v.description('Причина отклонения заявки — для заявителя'),
  v.transform((value) => value.trim()),
  v.nonEmpty('Причина отказа не может быть пустой'),
  v.maxLength(
    DECLINE_REASON_MAX_LENGTH,
    `Причина отказа — не длиннее ${DECLINE_REASON_MAX_LENGTH} символов`,
  ),
);

/**
 * Отклонение заявки в идущий поток ментором потока, с
 * причиной для заявителя. Правил нет: отклонить можно всегда, повторная
 * заявка — новой записью.
 */
export const DeclineEnrollmentRequestUcDef = UseCaseDef.define({
  name: 'declineEnrollmentRequest',
  label: 'Отклонить заявку в поток',
  description:
    'Отклоняет заявку в идущий поток с причиной, которую увидит заявитель; человек может подать заявку снова.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canDecideRequest,
  visible: true,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи-заявки'),
    reason: DeclineReasonVo,
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.REQUEST_NOT_PENDING,
  ],
  emits: [StudentEvents.requestDeclined],
  calls: [...APP_TASK_CALLS],
});
