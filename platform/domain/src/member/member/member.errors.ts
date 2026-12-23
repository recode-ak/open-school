import { ErrorDef, F } from 'dmg-core';
import * as v from 'valibot';

/** Ошибки агрегата `member`. */
export const MemberErrors = ErrorDef.define('MEMBER', {
  NOT_FOUND: {
    kind: 'not_found',
    label: 'Участник не найден',
    description:
      'Записи участника у человека нет: ролей платформы ему не выдавали, о личке бота ничего не известно.',
    payload: v.object({ uuid: F.uuid('человека') }),
  },
});
