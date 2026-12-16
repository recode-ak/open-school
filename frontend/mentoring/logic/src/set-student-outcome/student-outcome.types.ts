import type { ModuleOutcome } from '@o-scl/domain/stream/contract';

/** Положение записи студента: зачислен и не начал, учится, итог поставлен, ушёл. */
export type OutcomeState = 'enrolled' | 'studying' | 'completed' | 'left';

/** Как ушёл ушедший: покинул учёбу сам или перестал учиться. */
export type OutcomeLeft = 'self' | 'stopped';

/** Положение записи; у ушедшего — как ушёл, когда итог поставлен — он сам. */
export type OutcomeStanding = {
  readonly state: OutcomeState;
  readonly left?: OutcomeLeft;
  readonly current?: ModuleOutcome;
};

/** От чего зависит, что на экране «Итог» можно нажать. */
export type OutcomeAccess = {
  readonly canManage: boolean;
  readonly state: OutcomeState;
};
