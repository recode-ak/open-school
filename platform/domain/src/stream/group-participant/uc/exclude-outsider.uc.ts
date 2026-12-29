import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantErrors } from '../group-participant.errors';
import { GroupParticipantEvents } from '../group-participant.events';
import { GroupParticipantPolicy } from '../group-participant.policy';
import { OrganizerNoteVo } from '../group-participant.state';

/**
 * Исключение постороннего из группы студентов, возможно со словом
 * организатора. Основания считает домен по записям самого участника и ролям
 * школы: появилось основание — исключать нечего (`HAS_BASIS`). Исключённому
 * бот пишет причину и слово (уведомление по `outsiderExcluded`). Право —
 * `canDecide`.
 */
export const ExcludeOutsiderUcDef = UseCaseDef.define({
  name: 'excludeOutsider',
  label: 'Исключить постороннего из группы',
  description:
    'Организатор школы исключает из группы студентов того, кто вошёл в неё без основания; появилось основание — исключение отклоняется. Исключённому бот пишет причину и слово организатора, если оно есть.',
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
    GroupParticipantErrors.NOT_OUTSIDER,
    GroupParticipantErrors.HAS_BASIS,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [GroupParticipantEvents.outsiderExcluded],
});
