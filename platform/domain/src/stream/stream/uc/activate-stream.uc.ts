import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamEvents } from '../stream.events';
import { StreamPolicy } from '../stream.policy';
import { StreamRules } from '../stream.rules';

/**
 * Запуск потока: набор → идёт. Первый шаг студентам выдаёт прикладной слой
 * после записи потока (мост к legacy-студентам). Событие `launched` —
 * повод сообщения студентам и закрытия задачи «пора запустить».
 */
export const ActivateStreamUcDef = UseCaseDef.define({
  name: 'activateStream',
  label: 'Запустить поток',
  description:
    'Переводит поток из набора в активный; зачисленные студенты получают первый шаг.',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManage,
  rules: [StreamRules.rules.noBegunStream, StreamRules.rules.noBegunStudents],
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StreamErrors.POLIS_PENDING,
    StreamErrors.STUDENTS_BEGUN,
    StreamErrors.NOT_FOUND,
    StreamErrors.NOT_ENROLLING,
  ],
  emits: [StreamEvents.launched],
});
