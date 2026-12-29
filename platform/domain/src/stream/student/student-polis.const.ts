import {
  AddParticipantUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  PolisErrors,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  AddGoalUcDef,
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  OpenAppTaskUcDef,
  StartGoalUcDef,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';

/**
 * Операции, которыми в polis пишется учёба: цели студента и его проектов, урок.
 * Имя для новой цели — из сервиса людей.
 */
export const STUDY_POLIS_CALLS = [
  GetUsersByIdsUcDef,
  CreateProjectUcDef,
  AddGoalUcDef,
  StartGoalUcDef,
  CompleteProjectUcDef,
  StopProjectUcDef,
  OpenAppTaskUcDef,
  CloseAppTaskUcDef,
] as const;

/** Операции polis, которыми школа записывает действия студентов. */
export const STUDENT_POLIS_CALLS = [
  GetPolisUcDef,
  EnterPolisUcDef,
  JoinPolisUcDef,
  AddParticipantUcDef,
  LeaveParticipationUcDef,
  EndParticipationUcDef,
  SetOutcomeUcDef,
  ...STUDY_POLIS_CALLS,
] as const;

/**
 * Отказы polis, причину которых видит человек. Остальные значат, что школа
 * зовёт polis неверно: это сбой, а не ответ.
 */
export const STUDENT_POLIS_REFUSALS = [
  PolisErrors.CLOSED,
  PolisErrors.ENROLLMENT_CLOSED,
  PolisErrors.ALREADY_MEMBER,
  PolisErrors.ALREADY_PARTICIPANT,
  PolisErrors.NOT_PARTICIPANT,
  PolisErrors.PERSON_UNKNOWN,
  PolisErrors.PERIOD_NOT_FOUND,
  PolisErrors.PERIOD_DAY_EARLY,
] as const;
