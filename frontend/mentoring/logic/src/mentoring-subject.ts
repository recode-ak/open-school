import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';

/**
 * Субъект экранов модуля `mentoring`: тот, чьи потоки читаются, и носитель
 * ролей школы для прав `StreamPolicy` (форма — `StreamSubject` домена); в
 * контексте канала — `subject`.
 */
export type MentoringSubject = Pick<
  OpenSchoolSubject,
  'uuid' | 'isSchoolMentor' | 'isSchoolOrganizer' | 'isModerator'
>;
