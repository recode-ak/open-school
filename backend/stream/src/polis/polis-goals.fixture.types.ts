import type { AppTaskRow } from '@o-scl/domain/projects/contract';

export type FakeGoal = {
  readonly projectId: string;
  readonly polisId: string;
  /** Внешняя цель; нет — стоит прямо в полисе. */
  readonly goalId?: string;
  readonly name: string;
  readonly result: string;
  /** Вложенную взяли в работу. */
  readonly isStarted?: boolean;
  readonly state: 'open' | 'completed' | 'stopped';
  /** Слова или причина, с которыми закрыта. */
  readonly said?: string;
};

export type FakeTask = AppTaskRow & {
  readonly kind: string;
  readonly taskId: string;
};
