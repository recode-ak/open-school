import type { UserView } from '@o-scl/domain/user/contract';
import type { MemberView } from './member/member.ar';
import { OpenSchoolSubject, type SchoolRole } from './open-school-subject';

/** Миры бота: запись участника на диске (`members.json`) и её роли. */
export type { MemberRole, MemberState } from './member/member.state';

/** Человек теста: кто он в Open School — словами ролей, а не полями записи. */
export type OpenSchoolSubjectInit = {
  readonly uuid: string;
  readonly admin?: true;
  readonly author?: true;
  readonly school?: readonly SchoolRole[];
} & Partial<Pick<UserView, 'name' | 'nameSource' | 'timeZone'>> &
  Partial<Pick<MemberView, 'directChannel'>>;

/**
 * Субъект `OpenSchoolSubject` для тестов вне модуля `member`; без признаков —
 * обычный человек. Импорт `…/testing` разрешён только тестовому коду (TST-07).
 */
export function openSchoolSubject({
  admin,
  author,
  school = [],
  directChannel,
  ...person
}: OpenSchoolSubjectInit): OpenSchoolSubject {
  return OpenSchoolSubject.of({
    account: {
      name: 'Иван',
      ...person,
      ...(admin ? { admin } : {}),
      createdAt: 0,
      updatedAt: 0,
      version: 0,
    },
    member: {
      uuid: person.uuid,
      roles: author ? ['AUTHOR'] : [],
      ...(directChannel === undefined ? {} : { directChannel }),
    },
    school,
  });
}
