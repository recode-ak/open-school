import {
  CloseEnrollmentUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  GetPolisUcDef,
  OpenEnrollmentUcDef,
  PolisErrors,
} from '@o-scl/domain/polis/contract';
import {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  ProjectErrors,
} from '@o-scl/domain/projects/contract';
import { STUDY_POLIS_CALLS } from '../student/student-polis.const';

/** Операции polis, которыми школа записывает действия с потоком. */
export const STREAM_POLIS_CALLS = {
  create: [
    GetPolisUcDef,
    FoundPolisUcDef,
    CreateProjectUcDef,
    OpenEnrollmentUcDef,
  ],
  activate: [
    GetPolisUcDef,
    EnterPolisUcDef,
    CloseEnrollmentUcDef,
    ...STUDY_POLIS_CALLS,
  ],
  complete: [GetPolisUcDef, EnterPolisUcDef, CompleteProjectUcDef],
} as const;

/**
 * Отказы polis, причину которых видит человек. Остальные значат, что школа
 * зовёт polis неверно: это сбой, а не ответ.
 */
export const STREAM_POLIS_REFUSALS = [
  PolisErrors.CLOSED,
  PolisErrors.PERSON_UNKNOWN,
  ProjectErrors.INSIDE_OPEN,
  ProjectErrors.STAGES_NOT_ACCEPTED,
] as const;
