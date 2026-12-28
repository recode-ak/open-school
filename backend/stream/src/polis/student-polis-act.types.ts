import type {
  EnrollmentAttemptAr,
  StreamAr,
  StudentAr,
  StudentMark,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import type { Caller, OperationRef, Result } from 'dmg-core';
import type { Trace, UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';

/** Чем операция или задание делится с действием. */
export type StudentPolisActPort = {
  /** Сама операция: её имя — в журнале и в вызове polis. */
  readonly op: { readonly ref: OperationRef };
  readonly deps: Pick<
    StreamDeps,
    'streams' | 'students' | 'attempts' | 'polis' | 'app' | 'facades'
  >;
  /** От чьего имени шаг без человека. */
  readonly caller: Caller;
  readonly trace: Trace;
  /** Отдельная единица работы: «начато» фиксируется до polis. */
  readonly createUow: () => UnitOfWork;
};

/** Действие, готовое к polis: полис прочитан, запись начата. */
export type BegunAct = {
  readonly stream: StreamAr;
  readonly student: StudentAr;
  /** Шаги полиса, каким его застало действие. */
  readonly polis: StudentPolisSteps;
};

/** Чем операция дополняет «начато». */
export type BeginOptions<E> = {
  /**
   * Пускает ли поток, каким он стал за время чтения полиса; нет — действию всё
   * равно, запущен он или завершён. `marks` — отметки его записей.
   */
  readonly admit?: (
    stream: StreamAr,
    marks: readonly StudentMark[],
  ) => Result<void, E>;
  /** Попытка кодового слова — тратится вместе с «начато». */
  readonly attempt?: EnrollmentAttemptAr | undefined;
};
