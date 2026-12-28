import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentRules } from '../student.rules';

/**
 * Уход из группы студентов школы — команда сигнала сообщества: факт о
 * студенте. Живые записи в потоках школы выбирает `load`
 * (`SchoolStudentDqs.liveIn`), у каждой публикуется `leftGroup`; выбывшему и не
 * студенту событий нет — уход из группы не уход с потока, статус записи не
 * меняется.
 *
 * Вызывающий — только система (MAN-11).
 */
export const AcceptGroupLeaveUcDef = UseCaseDef.define({
  name: 'acceptGroupLeave',
  label: 'Принять уход из группы студентов',
  description:
    'Принимает уход из группы студентов школы: у каждой живой записи в потоках школы публикует событие leftGroup, выбывшему и не студенту — ничего.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  rules: [StudentRules.rules.noBegun],
  input: v.object({ userId: F.uuid('пользователя') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [StudentErrors.POLIS_PENDING],
  emits: [StudentEvents.leftGroup],
});
