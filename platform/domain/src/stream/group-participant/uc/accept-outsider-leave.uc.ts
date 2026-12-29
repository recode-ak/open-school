import {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Второй сигнал сообщества `left`: человек вышел из группы студентов. Вход в
 * обход снимается; о ком не решали — событие `outsiderLeft`, и задача о нём
 * закрывается. Участника нет или входа не было — пустой успех. Вызывающий —
 * только система (MAN-11).
 */
export const AcceptOutsiderLeaveUcDef = UseCaseDef.define({
  name: 'acceptOutsiderLeave',
  label: 'Принять выход из группы студентов',
  description:
    'Принимает выход из группы студентов школы: запись о входе без основания снимается; о ком не решали — событие `outsiderLeft`.',
  type: 'command',
  aggregate: GroupParticipantArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ userId: F.uuid('пользователя') }),
  output: v.pipe(v.optional(v.object({})), v.description('Без данных')),
  errors: [],
  calls: [CloseAppTaskUcDef, OpenAppTaskUcDef],
  emits: [GroupParticipantEvents.outsiderLeft],
});
