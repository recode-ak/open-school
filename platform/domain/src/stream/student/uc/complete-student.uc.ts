import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { MODULE_OUTCOMES } from '../student.state';

/**
 * Исход студента, который указывает ментор потока или администратор (исход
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
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    outcome: F.picklist(MODULE_OUTCOMES, 'исхода'),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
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
