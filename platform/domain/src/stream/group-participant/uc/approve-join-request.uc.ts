import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantErrors } from '../group-participant.errors';
import { GroupParticipantEvents } from '../group-participant.events';
import { GroupParticipantPolicy } from '../group-participant.policy';

/**
 * Организатор принимает заявку на вход: ждущая заявка становится
 * `approved/organizer` — это самостоятельное основание остаться в группе.
 * Право решать — `canDecide`; переход — `GroupParticipantAr.approve`.
 */
export const ApproveJoinRequestUcDef = UseCaseDef.define({
  name: 'approveJoinRequest',
  label: 'Одобрить заявку на вход в группу',
  description:
    'Организатор школы одобряет ждущую заявку: человек остаётся в группе студентов по решению организатора.',
  type: 'command',
  visible: true,
  aggregate: GroupParticipantArDef,
  callers: ['user'],
  policy: GroupParticipantPolicy.rules.canDecide,
  input: v.object({ participantId: F.uuid('участника группы') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    GroupParticipantErrors.NOT_FOUND,
    GroupParticipantErrors.REQUEST_NOT_PENDING,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [GroupParticipantEvents.joinApproved],
});
