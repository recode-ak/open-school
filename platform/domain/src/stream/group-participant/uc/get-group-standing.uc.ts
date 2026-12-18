import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantArDef } from '../group-participant.ar';

/**
 * Есть ли у вызывающего основание остаться в группе студентов школы — для
 * строки о группе после ухода из потока (прощание, «перестал учиться»):
 * основания нет — бот выводит человека из группы, и об этом говорит строка.
 * Основания — те же, что у исключения (`GroupBasesDqs`): учится, хочет дальше,
 * выпускник, роль школы, решение организатора. `allowAll`: спрашивают только
 * про себя, ни `userId`, ни записей во входе нет. Верно и для того, кто в
 * группу не входил: ответ — об основании, а не о членстве.
 */
export const GetGroupStandingUcDef = UseCaseDef.define({
  name: 'getGroupStanding',
  label: 'Основание остаться в группе студентов',
  description:
    'Есть ли у вызывающего основание остаться в группе студентов школы: учится, хочет учиться дальше, выпускник, роль школы или решение организатора.',
  type: 'query',
  visible: true,
  aggregate: GroupParticipantArDef,
  callers: ['user'],
  policy: allowAll,
  input: v.object({}),
  output: v.object({
    hasBasis: F.boolean(
      'у вызывающего есть основание остаться в группе студентов школы',
    ),
  }),
  errors: [],
});
