import type { ModuleOutcome } from '@o-scl/domain/stream/contract';

/** Положение записи студента: зачислен и не начал, учится, итог поставлен, ушёл. */
export type OutcomeState = 'enrolled' | 'studying' | 'completed' | 'left';

/** Положение записи и, когда итог поставлен, он сам. */
export type OutcomeStanding = {
  readonly state: OutcomeState;
  readonly current?: ModuleOutcome;
};

/** От чего зависит, что на экране «Итог» можно нажать. */
export type OutcomeAccess = {
  readonly canManage: boolean;
  readonly state: OutcomeState;
};
