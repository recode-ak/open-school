import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantErrors } from '../group-participant.errors';
import { GroupParticipantEvents } from '../group-participant.events';
import { GroupParticipantPolicy } from '../group-participant.policy';

/**
 * Решение оставить участника без основания в группе студентов. Основания
 * считает домен по записям самого участника и ролям школы: появилось
 * основание — решать нечего (`HAS_BASIS`). Право — `canDecide`.
 */
export const KeepOutsiderUcDef = UseCaseDef.define({
  name: 'keepOutsider',
  label: 'Оставить участника без основания',
  description:
    'Организатор школы оставляет в группе студентов того, кто вошёл без основания: решение организатора становится его основанием, и о нём больше не спрашивают, пока он не выйдет из группы.',
  type: 'command',
  aggregate: GroupParticipantArDef,
  callers: ['user'],
  visible: true,
  policy: GroupParticipantPolicy.rules.canDecide,
  input: v.object({ participantId: F.uuid('участника группы') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [
    GroupParticipantErrors.NOT_FOUND,
    GroupParticipantErrors.NOT_OUTSIDER,
    GroupParticipantErrors.HAS_BASIS,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [GroupParticipantEvents.outsiderKept],
});
