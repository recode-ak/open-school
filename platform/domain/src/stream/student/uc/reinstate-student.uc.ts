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
 * Возврат выбывшего в идущий поток ментором потока.
 * Шаг возобновления выбирает `StudentReinstatementDcs` по снимку потока.
 * Повтор даёт `NOT_ABANDONED` от `StudentAr`. Допуск к модулю не
 * перепроверяется.
 */
export const ReinstateStudentUcDef = UseCaseDef.define({
  name: 'reinstateStudent',
  label: 'Вернуть студента в поток',
  description:
    'Возвращает выбывшего студента в идущий поток: он снова учится с прежними шагами, причина ухода снимается, бездействие считается от возврата; нельзя, если поток не идёт.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canReinstate,
  visible: true,
  rules: [StudentRules.rules.noBegun, StudentRules.rules.streamRunning],
  calls: [...STUDENT_POLIS_CALLS],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.POLIS_SILENT,
    ...STUDENT_POLIS_REFUSALS,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.NOT_ABANDONED,
    StudentErrors.RETURN_CLOSED,
  ],
  emits: [StudentEvents.reinstated],
});
