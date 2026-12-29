import {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Заявка на вход в группу студентов школы — команда сигнала сообщества
 * `requested`. Основание есть — заявка одобряется сама, иначе ждёт
 * решения организатора. `userId` обязателен: профиль подавшего заводит
 * регистрация гостя. Вызывающий — только система (MAN-11).
 */
export const RequestGroupJoinUcDef = UseCaseDef.define({
  name: 'requestGroupJoin',
  label: 'Заявка на вход в группу студентов',
  description:
    'Подаёт заявку на вход в группу студентов школы: с основанием заявка одобряется сама, без основания ждёт решения организатора.',
  type: 'command',
  aggregate: GroupParticipantArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ userId: F.uuid('пользователя') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [],
  calls: [CloseAppTaskUcDef, OpenAppTaskUcDef],
  emits: [
    GroupParticipantEvents.joinRequested,
    GroupParticipantEvents.joinApproved,
  ],
});
