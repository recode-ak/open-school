import { PolicyDef, Rule } from 'dmg-core';
import type { OpenSchoolSubject } from '../open-school-subject';

/** Субъект операций модуля: вопросы ролей — у `OpenSchoolSubject`. */
export type MemberSubject = Pick<
  OpenSchoolSubject,
  'uuid' | 'isModerator' | 'isAuthor' | 'isSchoolMentor' | 'isSchoolOrganizer'
>;

const canManageRoles = Rule.of({
  name: 'canManageRoles',
  label: 'Модератор управляет ролями платформы',
  denyMessage: 'Недостаточно прав для выполнения действия',
  check: (subject: MemberSubject) => subject.isModerator(),
});

/**
 * Права на участников: роли платформы выдаёт и снимает модератор.
 * Остальное ограничено `callers` и тем, что человек пишет только о себе, —
 * `allowAll` в Def UC.
 */
export const MemberPolicy = PolicyDef.define({
  name: 'member',
  label: 'Права на участников',
  description: 'Кто выдаёт роли платформы — модератор.',
  rules: {
    canManageRoles,
  },
});
