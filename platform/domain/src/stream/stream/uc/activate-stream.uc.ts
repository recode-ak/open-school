import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamEvents } from '../stream.events';
import { StreamPolicy } from '../stream.policy';
import { StreamRules } from '../stream.rules';
import {
  STREAM_POLIS_CALLS,
  STREAM_POLIS_REFUSALS,
} from '../stream-polis.const';

/**
 * Запуск потока: набор → идёт, в polis набор закрывается. Первый шаг студентам
 * выдаёт прикладной слой той же записью. Событие `launched` —
 * повод сообщения студентам.
 */
export const ActivateStreamUcDef = UseCaseDef.define({
  name: 'activateStream',
  label: 'Запустить поток',
  description:
    'Переводит поток из набора в активный; зачисленные студенты получают первый шаг. Последним закрывает в polis дело «Запустить поток».',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManage,
  rules: [StreamRules.rules.noBegunStream, StreamRules.rules.noBegunStudents],
  calls: [...STREAM_POLIS_CALLS.activate, CloseAppTaskUcDef],
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    ...STREAM_POLIS_REFUSALS,
    StreamErrors.POLIS_SILENT,
    StreamErrors.POLIS_PENDING,
    StreamErrors.STUDENTS_BEGUN,
    StreamErrors.NOT_FOUND,
    StreamErrors.NOT_ENROLLING,
  ],
  emits: [StreamEvents.launched],
});
