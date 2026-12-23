import type { SchoolRole } from '@o-scl/domain/member/contract';
import type { STUDENT_GROUP_KEY } from './student-group.const';

/** Ключ сообщества группы студентов школы. */
export type StudentGroupKey = typeof STUDENT_GROUP_KEY;

/** Цель реакции сообщества группы студентов: исключение, одобрение или отклонение. */
export type GroupMemberTarget = {
  readonly community: StudentGroupKey;
  readonly person: string;
};

/**
 * Основание членства в группе студентов школы: `studying` — живая
 * запись, `wants_to_continue` — завершил и выбрал «дальше» или «повторить»,
 * `graduate` — выпускник, чью тему ещё не удалил бот, `school_role` — роль
 * школы (ментор или организатор), `organizer_decision` — заявку одобрил
 * организатор школы.
 */
export type GroupBasis =
  | 'studying'
  | 'wants_to_continue'
  | 'graduate'
  | 'school_role'
  | 'organizer_decision';

/**
 * Факты человека, которых нет в его записях студента: роли школы и потоки,
 * тему которых удалил бот. Приносит вызывающий — DQS репозиториев и часов не
 * знает. Решение организатора по заявке берут из записи участника те, кто её
 * держит (`GroupAdmissionDcs`, `GroupOutsidersDqs`).
 */
export type GroupPersonFacts = {
  readonly schoolRoles: readonly SchoolRole[];
  readonly removedTopicStreamIds: ReadonlySet<string>;
};

/** Все факты оснований: факты человека и решение организатора. */
export type GroupBasisFacts = GroupPersonFacts & {
  /** Заявку одобрил организатор школы: основание `organizer_decision`. */
  readonly admittedByOrganizer: boolean;
};
