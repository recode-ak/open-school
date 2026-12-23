import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';

/**
 * Субъект экрана «Главное меню»: роли для двери «Менторинг», имя для
 * приветствия и вопрос «имя временное?»; в контексте канала — `subject`.
 */
export type HomeSubject = Pick<
  OpenSchoolSubject,
  'isSchoolMentor' | 'isModerator' | 'isNameDefault' | 'name'
>;
