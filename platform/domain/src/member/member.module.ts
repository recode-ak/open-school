import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
// gen:defs:imports

/**
 * Модуль участника: пока только субъект приложения (`OpenSchoolSubject`).
 * Своих данных и операций нет — личка бота и роль автора лежат в `user`.
 */
export const MemberModuleDef = ModuleDef.define({
  name: 'member',
  label: 'Участник Open School',
  description:
    'Кто человек в Open School: администратор, автор, ментор или организатор школы. Пока — только субъект вызова, его спрашивают права модулей; агрегатов, UC, ER и Job нет.',
  dependsOn: [
    UserModuleDef,
    // gen:defs:dependsOn
  ],
  aggregates: [
    // gen:defs:aggregates
  ],
  useCases: [
    // gen:defs:useCases
  ],
  reactions: [
    // gen:defs:reactions
  ],
  jobs: [
    // gen:defs:jobs
  ],
});
