import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';

/**
 * Просьба ушедшего вернуться в идущий поток — о своей записи (`isSelf`).
 * Запись — своя самая новая в потоке (`OwnStudentDqs`): `studentId` входа
 * должен ей совпадать, иначе `NOT_FOUND`. Статус «ушёл» до решения ментора не
 * меняется; решение — `reinstateStudent` или `declineReturnRequest`.
 */
export const RequestReturnUcDef = UseCaseDef.define({
  name: 'requestReturn',
  label: 'Попроситься обратно в поток',
  description:
    'Ушедший из идущего потока просит ментора вернуть его: просьба записывается в его запись, ментору приходит задача; примет — человек продолжит с того же шага.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.isSelf,
  rules: [
    StudentRules.rules.noBegun,
    StudentRules.rules.streamRunningForReturn,
  ],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи ушедшего'),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.RETURN_REQUEST_CLOSED,
    StudentErrors.STUDYING_THIS_STREAM,
    StudentErrors.NOT_ABANDONED,
    StudentErrors.RETURN_PENDING,
  ],
  emits: [StudentEvents.returnRequested],
  calls: [...APP_TASK_CALLS],
});
