import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';
import { MODULE_OUTCOMES } from '../student.state';
import {
  STUDENT_POLIS_CALLS,
  STUDENT_POLIS_REFUSALS,
} from '../student-polis.const';

/**
 * Исход студента, который указывает ментор потока или модератор (исход
 * можно сменить). `completed` — первая постановка, `outcomeChanged` — смена
 * на другой исход; сброс
 * выбранного «что дальше» при смене — `nextPreferenceChosen`. Уход с учёбы
 * исходом не ставится: студент уходит сам или запись делает платформа по
 * сроку без занятий (D-OS-23).
 */
export const CompleteStudentUcDef = UseCaseDef.define({
  name: 'completeStudent',
  label: 'Указать исход студента',
  description:
    'Фиксирует исход студента в потоке: пройден (advanced), пройден, но не освоен (not_advanced) или не пройден (unfinished).',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canComplete,
  visible: true,
  rules: [StudentRules.rules.noBegun],
  calls: [...STUDENT_POLIS_CALLS],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    outcome: F.picklist(MODULE_OUTCOMES, 'исхода'),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.POLIS_SILENT,
    ...STUDENT_POLIS_REFUSALS,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.NOT_COMPLETABLE,
  ],
  emits: [
    StudentEvents.completed,
    StudentEvents.outcomeChanged,
    StudentEvents.nextPreferenceChosen,
  ],
});
