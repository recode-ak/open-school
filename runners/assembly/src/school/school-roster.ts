import type { SchoolRole } from '@o-scl/domain/member/contract';

/**
 * Роли людей в школе по спискам сборки: менторы и организаторы — uuid'ы,
 * которые задаёт `U7_SCHOOL_STATIC` (тесты и скрипты — порт школы). Роль
 * `MENTOR` записи пользователя на права не влияет. Ссылка на группу студентов —
 * из `school.studentGroup.inviteUrl`.
 */
export class SchoolRoster {
  private readonly mentors: ReadonlySet<string>;
  private readonly organizers: readonly string[];
  private readonly inviteUrl: string | undefined;

  constructor(
    mentorIds: readonly string[],
    organizerIds: readonly string[],
    groupInviteUrl?: string,
  ) {
    this.mentors = new Set(mentorIds);
    this.organizers = [...organizerIds];
    this.inviteUrl = groupInviteUrl;
  }

  /** Роли человека в школе; посторонний — пусто. */
  rolesOf(userId: string): SchoolRole[] {
    const roles: SchoolRole[] = [];
    if (this.mentors.has(userId)) roles.push('MENTOR');
    if (this.organizers.includes(userId)) roles.push('ORGANIZER');
    return roles;
  }

  /** Организаторы школы в порядке списка — получатели групповых уведомлений. */
  organizerIds(): readonly string[] {
    return this.organizers;
  }

  /** Ссылка школы на группу студентов; сборка её не задала — undefined. */
  groupInviteUrl(): string | undefined {
    return this.inviteUrl;
  }
}
