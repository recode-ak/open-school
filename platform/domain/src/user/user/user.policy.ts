import { type Identified, PolicyDef, Rule } from 'dmg-core';

/**
 * Субъект операций модуля — форма, а не класс: кто вызвал и администратор ли
 * он. Субъект приложения ей отвечает, сам модуль его не знает.
 */
export type UserSubject = Identified & { isAdmin(): boolean };

const isAdmin = (subject: UserSubject) => subject.isAdmin();

const canListUsers = Rule.of({
  name: 'canListUsers',
  label: 'Администратор видит список людей',
  denyMessage: 'Список людей видит только администратор',
  check: isAdmin,
});

const canManageRoles = Rule.of({
  name: 'canManageRoles',
  label: 'Администратор управляет ролями',
  denyMessage: 'Недостаточно прав для выполнения действия',
  check: isAdmin,
});

const canManageAdmins = Rule.of({
  name: 'canManageAdmins',
  label: 'Администратор назначает администраторов',
  denyMessage: 'Недостаточно прав для выполнения действия',
  check: isAdmin,
});

/**
 * Права на пользователей: администраторов назначает, роли выдаёт и список людей видит только
 * администратор — исключения `STUDENT` из legacy не переносятся.
 * Остальное чтение ограничено `callers` и видом ответа — `allowAll` в Def UC.
 */
export const UserPolicy = PolicyDef.define({
  name: 'user',
  label: 'Права на пользователей',
  description:
    'Кто видит список людей, назначает администраторов и управляет ролями — администратор платформы.',
  rules: {
    canListUsers,
    canManageAdmins,
    canManageRoles,
  },
});
