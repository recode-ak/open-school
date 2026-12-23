import type { UserView } from '@o-scl/domain/user/contract';
import type { MemberView } from './member/member.ar';
import type { MemberRole } from './member/member.state';
import { OpenSchoolSubject, type SchoolRole } from './open-school-subject';

/** Миры бота: запись участника на диске (`members.json`) и её роли. */
export type { MemberRole, MemberState } from './member/member.state';

/** Человек теста: кто он в Open School — словами ролей, а не полями записи. */
export type OpenSchoolSubjectInit = {
  readonly uuid: string;
  readonly moderator?: true;
  readonly author?: true;
  readonly school?: readonly SchoolRole[];
} & Partial<Pick<UserView, 'name' | 'nameSource' | 'timeZone'>> &
  Partial<Pick<MemberView, 'directChannel'>>;

/**
 * Субъект `OpenSchoolSubject` для тестов вне модуля `member`; без признаков —
 * обычный человек. Импорт `…/testing` разрешён только тестовому коду (TST-07).
 */
export function openSchoolSubject({
  moderator,
  author,
  school = [],
  directChannel,
  ...person
}: OpenSchoolSubjectInit): OpenSchoolSubject {
  const roles: MemberRole[] = [];
  if (moderator) roles.push('MODERATOR');
  if (author) roles.push('AUTHOR');
  return OpenSchoolSubject.of({
    account: {
      name: 'Иван',
      ...person,
      createdAt: 0,
    },
    member: {
      uuid: person.uuid,
      roles,
      ...(directChannel === undefined ? {} : { directChannel }),
    },
    school,
  });
}
