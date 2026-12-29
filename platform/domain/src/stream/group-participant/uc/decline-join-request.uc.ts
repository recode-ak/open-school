import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantErrors } from '../group-participant.errors';
import { GroupParticipantEvents } from '../group-participant.events';
import { GroupParticipantPolicy } from '../group-participant.policy';
import { OrganizerNoteVo } from '../group-participant.state';

/**
 * Организатор отклоняет заявку на вход, возможно со своим словом.
 * Подавшему бот пишет об отказе (уведомление по `joinDeclined`), реакция
 * сообщества `decline` — как была. Право решать — `canDecide`; переход — `GroupParticipantAr.decline`.
 */
export const DeclineJoinRequestUcDef = UseCaseDef.define({
  name: 'declineJoinRequest',
  label: 'Отклонить заявку на вход в группу',
  description:
    'Организатор школы отклоняет ждущую заявку, возможно со своим словом: в группу человек не попадает, бот пишет ему об отказе, повторить заявку он может.',
  type: 'command',
  visible: true,
  aggregate: GroupParticipantArDef,
  callers: ['user'],
  policy: GroupParticipantPolicy.rules.canDecide,
  input: v.object({
    participantId: F.uuid('участника группы'),
    note: v.optional(OrganizerNoteVo),
  }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    GroupParticipantErrors.NOT_FOUND,
    GroupParticipantErrors.REQUEST_NOT_PENDING,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [GroupParticipantEvents.joinDeclined],
});
