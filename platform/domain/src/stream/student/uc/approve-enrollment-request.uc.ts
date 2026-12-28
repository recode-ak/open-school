import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';
import {
  STUDENT_POLIS_CALLS,
  STUDENT_POLIS_REFUSALS,
} from '../student-polis.const';

/**
 * Одобрение заявки в идущий поток ментором потока:
 * запись учится с первого шага снимка на момент одобрения. Правила — те же
 * «поток открыт» и «есть шаги», что при записи (поток мог завершиться, пока
 * заявка ждала); повтор даёт `REQUEST_NOT_PENDING` от `StudentAr`. Допуск к
 * модулю не перепроверяется.
 */
export const ApproveEnrollmentRequestUcDef = UseCaseDef.define({
  name: 'approveEnrollmentRequest',
  label: 'Принять заявку в поток',
  description:
    'Принимает заявку в идущий поток: человек начинает учиться с первого шага программы потока; нельзя, если поток уже завершён.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canDecideRequest,
  visible: true,
  rules: [
    StudentRules.rules.noBegun,
    StudentRules.rules.streamOpen,
    StudentRules.rules.streamHasSteps,
  ],
  calls: [...STUDENT_POLIS_CALLS],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи-заявки'),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.POLIS_SILENT,
    ...STUDENT_POLIS_REFUSALS,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.REQUEST_NOT_PENDING,
    StudentErrors.ENROLLMENT_CLOSED,
    StudentErrors.NO_STEPS,
  ],
  emits: [StudentEvents.requestApproved],
});
