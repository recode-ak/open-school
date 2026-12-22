import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef, MemberView } from '../member.ar';
import { MemberErrors } from '../member.errors';
import { MemberState } from '../member.state';

/**
 * Участник по uuid человека — только системе: резолвер `Caller` строит из него
 * субъекта. Субъекта у вызова нет — `allowAll`. Записи нет — отказ, а не пустой
 * участник: «не заводили» решает вызывающий.
 */
export const GetMemberUcDef = UseCaseDef.define({
  name: 'getMember',
  label: 'Участник по человеку',
  description:
    'Роли платформы и личка бота человека по его uuid — для системы; записи участника нет — MEMBER_NOT_FOUND.',
  type: 'query',
  aggregate: MemberArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ uuid: MemberState.entries.uuid }),
  output: MemberView,
  errors: [MemberErrors.NOT_FOUND],
});
