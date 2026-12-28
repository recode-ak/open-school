import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
} from '../../../projects/contract';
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
 * Завершение потока: идёт → завершён, вместе с его проектом в polis. Порядок отказов как в legacy: сначала
 * студенты без исхода (`studentsSettled`), затем статус потока. Событие
 * `completed` — повод для переименования темы и уведомлений.
 */
export const CompleteStreamUcDef = UseCaseDef.define({
  name: 'completeStream',
  label: 'Завершить поток',
  description:
    'Завершает активный поток, если у каждого студента есть исход. Сначала закрывает в polis дело «Завершить поток» и дела, чей срок вышел. Ждут только отзывы — STREAM_REVIEWS_OPEN, что-то ещё — PROJECT_INSIDE_OPEN.',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManage,
  rules: [
    StreamRules.rules.noBegunStream,
    StreamRules.rules.noBegunStudents,
    StreamRules.rules.studentsSettled,
  ],
  emits: [StreamEvents.completed],
  calls: [...STREAM_POLIS_CALLS.complete, ListAppTasksUcDef, CloseAppTaskUcDef],
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    ...STREAM_POLIS_REFUSALS,
    StreamErrors.POLIS_SILENT,
    StreamErrors.POLIS_PENDING,
    StreamErrors.STUDENTS_BEGUN,
    StreamErrors.NOT_FOUND,
    StreamErrors.STUDENTS_IN_PROGRESS,
    StreamErrors.REVIEWS_OPEN,
    StreamErrors.NOT_ACTIVE,
  ],
});
