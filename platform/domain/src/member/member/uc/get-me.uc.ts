import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef } from '../member.ar';

/**
 * Кто я в Open School: роли платформы и школы вместе. Ответ — из субъекта
 * вызова: запись участника ролей школы не знает. Экрана у операции нет: её читает
 * агент, поэтому `visible` не объявлен (UI-11).
 */
export const GetMeUcDef = UseCaseDef.define({
  name: 'getMe',
  label: 'Кто я',
  description:
    'Uuid спросившего — вход для операций о нём самом — и его роли; пусто — ролей нет, это обычный участник или студент.',
  type: 'query',
  aggregate: MemberArDef,
  callers: ['user'],
  policy: allowAll,
  input: v.object({}),
  output: v.object({
    userId: F.uuid('спросившего'),
    roles: v.pipe(
      v.array(
        F.picklist(
          ['MODERATOR', 'AUTHOR', 'MENTOR', 'ORGANIZER'],
          'Роль: MODERATOR — модератор Open School; AUTHOR — автор контента; MENTOR — ментор школы; ORGANIZER — организатор школы',
        ),
      ),
      v.description('Роли спросившего на платформе и в школе'),
    ),
  }),
  errors: [],
});
