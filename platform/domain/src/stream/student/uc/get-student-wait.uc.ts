import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentPolicy } from '../student.policy';
import { WaitWhatVo } from '../student.types';

/**
 * Сколько своя запись ждёт решения ментора по задаче `what` — для вести
 * ждущему (SC-4): полные сутки от «ждёт с» (`StudentAr.waitDays`). Читает
 * сам студент — получатель вести. Уже не ждёт — `NOT_WAITING`.
 */
export const GetStudentWaitUcDef = UseCaseDef.define({
  name: 'getStudentWait',
  label: 'Сколько ждёт запись',
  description:
    'Сколько полных суток своя запись ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу; видит сам студент.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canSeeWait,
  visible: true,
  input: v.object({
    studentId: F.uuid('записи студента'),
    what: WaitWhatVo,
  }),
  output: v.object({
    days: v.pipe(F.int('полных суток от «ждёт с»'), v.minValue(0)),
  }),
  errors: [StudentErrors.NOT_FOUND, StudentErrors.NOT_WAITING],
});
