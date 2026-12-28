import type {
  EnrollmentAttemptAr,
  StreamAr,
  StudentAr,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import type { Caller, Timestamp } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';
import type { CallPolis } from './stream-polis-steps.types';

/** Чем операция делится с действием: её вызовы, единицы работы и часы. */
export type StudentPolisActPort = {
  readonly deps: Pick<StreamDeps, 'students' | 'attempts' | 'polis' | 'app'>;
  /** Имя операции — источник записи в журнале. */
  readonly source: string;
  /** От чьего имени шаг без человека. */
  readonly caller: Caller;
  readonly call: CallPolis;
  /** Отдельная единица работы: «начато» фиксируется до polis. */
  readonly createUow: () => UnitOfWork;
  readonly now: () => Timestamp;
};

/** Действие, готовое к polis: полис прочитан, запись начата. */
export type BegunAct = {
  readonly stream: StreamAr;
  readonly student: StudentAr;
  /** Шаги полиса, каким его застало действие. */
  readonly polis: StudentPolisSteps;
  /** Попытка кодового слова — тратится вместе с «начато». */
  readonly attempt?: EnrollmentAttemptAr | undefined;
};
