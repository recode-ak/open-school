import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Заявка решена — задача уходит у всех организаторов, где бы её ни решили:
 * одобрена (организатором или по основанию) или отклонена.
 */
export const CloseJoinRequestTasksErDef = EventReactionDef.define({
  name: 'closeJoinRequestTasks',
  label: 'Закрыть задачи по заявке в группу',
  description:
    'Когда заявка в группу студентов одобрена или отклонена, задачи по ней закрываются у всех организаторов с исходом «решено».',
  on: [
    GroupParticipantEvents.joinApproved,
    GroupParticipantEvents.joinDeclined,
  ],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
