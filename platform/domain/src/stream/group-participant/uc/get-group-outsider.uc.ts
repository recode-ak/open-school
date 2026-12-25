import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupOutsiderStatusVo } from '../../group-outsiders.types';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantErrors } from '../group-participant.errors';
import { GroupParticipantPolicy } from '../group-participant.policy';

/**
 * Участник без основания для карточки задачи организатора: человек, момент
 * входа и решение по нему. Видят те, кто вправе решать (`canDecide`). Записи
 * участника нет — `NOT_FOUND`.
 */
export const GetGroupOutsiderUcDef = UseCaseDef.define({
  name: 'getGroupOutsider',
  label: 'Участник без основания',
  description:
    'Вход участника в группу без основания и решение по нему — для карточки задачи организатора.',
  type: 'query',
  aggregate: GroupParticipantArDef,
  callers: ['user'],
  visible: true,
  policy: GroupParticipantPolicy.rules.canDecide,
  input: v.object({ participantId: F.uuid('участника группы') }),
  output: v.object({
    userId: F.uuid('участника без основания'),
    since: v.optional(F.timestamp('входа в группу без основания')),
    status: GroupOutsiderStatusVo,
  }),
  errors: [GroupParticipantErrors.NOT_FOUND],
});
