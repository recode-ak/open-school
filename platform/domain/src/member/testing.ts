import type { UserView } from '@o-scl/domain/user/contract';
import { OpenSchoolSubject, type SchoolRole } from './open-school-subject';

/** Миры бота: запись участника на диске (`members.json`) и её роли. */
export type { MemberRole, MemberState } from './member/member.state';

/** Человек теста: кто он в Open School — словами ролей, а не полями записи. */
export type OpenSchoolSubjectInit = {
  readonly uuid: string;
  readonly admin?: true;
  readonly author?: true;
  readonly school?: readonly SchoolRole[];
} & Partial<
  Pick<UserView, 'name' | 'nameSource' | 'timeZone' | 'directChannel'>
>;

/**
 * Субъект `OpenSchoolSubject` для тестов вне модуля `member`; без признаков —
 * обычный человек. Импорт `…/testing` разрешён только тестовому коду (TST-07).
 */
export function openSchoolSubject({
  admin,
  author,
  school = [],
  ...person
}: OpenSchoolSubjectInit): OpenSchoolSubject {
  const roles: NonNullable<UserView['roles']> = ['GUEST'];
  if (admin) roles.push('ADMIN');
  if (author) roles.push('AUTHOR');
  return OpenSchoolSubject.of({
    account: {
      name: 'Иван',
      ...person,
      roles,
      createdAt: 0,
      updatedAt: 0,
      version: 0,
    },
    school,
  });
}
