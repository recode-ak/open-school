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
 * Причина отказа по просьбе вернуться: края обрезаются, пустая — ошибка
 * входа (как у отказа заявки, `decline-enrollment-request.uc.ts`; подсказка —
 * своя). Смысл и описание стоят до преобразования: JSON Schema обрывается на
 * первом `transform`.
 */
const ReturnDeclineReasonVo = v.pipe(
  F.meaning(v.string(), {
    label: 'Причина отказа',
    hint: 'Её увидит человек, который просился обратно',
  }),
  v.description('Причина отказа по просьбе вернуться — для попросившегося'),
  v.transform((value) => value.trim()),
  v.nonEmpty('Причина отказа не может быть пустой'),
  v.maxLength(
    DECLINE_REASON_MAX_LENGTH,
    `Причина отказа — не длиннее ${DECLINE_REASON_MAX_LENGTH} символов`,
  ),
);

/**
 * Отказ ментора потока по ждущей просьбе ушедшего вернуться, с причиной для
 * человека. Правил нет: отказать можно и в неидущем потоке; попроситься снова
 * можно, пока поток идёт.
 */
export const DeclineReturnRequestUcDef = UseCaseDef.define({
  name: 'declineReturnRequest',
  label: 'Отклонить просьбу вернуться',
  description:
    'Отклоняет просьбу ушедшего вернуться в поток с причиной, которую он увидит; запись остаётся «ушёл», попроситься снова можно.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canDecideRequest,
  visible: true,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи ушедшего'),
    reason: ReturnDeclineReasonVo,
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.RETURN_NOT_PENDING,
  ],
  emits: [StudentEvents.returnDeclined],
  calls: [...APP_TASK_CALLS],
});
