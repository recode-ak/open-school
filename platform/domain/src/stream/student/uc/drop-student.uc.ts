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

/** Самовыход студента из потока: зачислен | учится → ушёл `{ self, voluntary }`. */
export const DropStudentUcDef = UseCaseDef.define({
  name: 'dropStudent',
  label: 'Выйти из потока',
  description: 'Студент сам покидает учёбу в потоке — по своему решению.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.isSelf,
  rules: [StudentRules.rules.noBegun],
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
    StudentErrors.NOT_STUDYING,
  ],
  emits: [StudentEvents.abandoned],
});
