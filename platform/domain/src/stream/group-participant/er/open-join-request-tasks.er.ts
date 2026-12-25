import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Заявка в группу ждёт решения — задача в «Моих задачах» каждого организатора
 * школы. Ключ задачи — участник группы, `refs` — участник и подавший.
 */
export const OpenJoinRequestTasksErDef = EventReactionDef.define({
  name: 'openJoinRequestTasks',
  label: 'Открыть задачи по заявке в группу',
  description:
    'Когда человек подал заявку в группу студентов без основания, каждому организатору школы открывается задача «заявка ждёт решения».',
  on: [GroupParticipantEvents.joinRequested],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
