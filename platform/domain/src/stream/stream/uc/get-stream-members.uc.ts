import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MEMBER_STATUSES } from '../../student/student.state';
import { RosterEntryVo } from '../../student/student.types';
import { StreamArDef, StreamInPolis } from '../stream.ar';

/**
 * Состав потока для других модулей: сам поток (полис, название, старт), ментор и
 * студенты со статусами; `roster` —
 * отставание по каждому (медиана — по учащимся). Заявок в составе нет: статус
 * — только статус участника. Потока нет — `undefined`.
 * `allowAll`: вызывают система и экраны без прав; виден человеку — статусы
 * студентов показывают карточка потока и карточка отзыва.
 */
export const GetStreamMembersUcDef = UseCaseDef.define({
  name: 'getStreamMembers',
  label: 'Состав потока',
  description:
    'Поток, его ментор и студенты со статусами и признаком «не начинал»; потока нет — пусто.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['system', 'user', 'guest'],
  visible: true,
  policy: allowAll,
  input: v.object({
    streamId: F.uuid('потока'),
  }),
  output: v.optional(
    v.object({
      ...v.pick(StreamInPolis, ['polisId', 'title', 'startDate']).entries,
      mentorId: F.uuid('ментора потока'),
      students: v.pipe(
        v.array(
          v.object({
            studentId: F.uuid('записи студента'),
            userId: F.uuid('студента'),
            status: F.picklist(MEMBER_STATUSES, 'статуса студента в потоке'),
            neverStarted: F.boolean('студент не начинал учёбу'),
            inProgress: F.boolean('студент учится или только зачислен'),
          }),
        ),
        v.description('Студенты потока со статусами'),
      ),
      roster: v.optional(
        v.pipe(
          v.array(RosterEntryVo),
          v.description(
            'Отставание каждого студента на момент запроса: время без активности (без пауз) и уровень',
          ),
        ),
      ),
    }),
  ),
  errors: [],
});

/** Состав потока; `undefined` — потока нет. */
export type StreamMembersView = OutputOf<typeof GetStreamMembersUcDef>;
