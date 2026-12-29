import {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Вступление в группу студентов школы — команда сигнала сообщества `joined`.
 * Основание есть — тишина; нет — вход в обход и событие `outsiderJoined` для
 * организаторов. `userId` обязателен: профиль вступившего заводит регистрация
 * гостя. Вызывающий — только система (MAN-11).
 */
export const AcceptGroupJoinUcDef = UseCaseDef.define({
  name: 'acceptGroupJoin',
  label: 'Принять вступление в группу студентов',
  description:
    'Принимает вступление в группу студентов школы: у кого нет основания состоять в ней, тот попадает в посторонние, и организаторы получают событие.',
  type: 'command',
  aggregate: GroupParticipantArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ userId: F.uuid('пользователя') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [],
  calls: [CloseAppTaskUcDef, OpenAppTaskUcDef],
  emits: [GroupParticipantEvents.outsiderJoined],
});
