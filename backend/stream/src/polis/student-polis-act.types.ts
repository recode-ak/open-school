import type {
  EnrollmentAttemptAr,
  STUDENT_POLIS_REFUSALS,
  StreamAr,
  StreamErrors,
  StudentAr,
  StudentErrors,
  StudentMark,
  StudentPolisSteps,
} from '@o-scl/domain/stream';
import type { CoreError, ErrorOf, Result } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';
import type { ActPolisPort } from './act-polis.types';

/** Чем операция или задание делится с действием студента. */
export type StudentPolisActPort = ActPolisPort & {
  readonly deps: Pick<
    StreamDeps,
    | 'streams'
    | 'students'
    | 'attempts'
    | 'participants'
    | 'schoolId'
    | 'polis'
    | 'taskTurns'
    | 'app'
    | 'facades'
  >;
  /** Отдельная единица работы: «начато» фиксируется до polis. */
  readonly createUow: () => UnitOfWork;
};

/** Отказ действия студента, причину которого видит человек. */
export type StudentPolisError =
  | ErrorOf<(typeof STUDENT_POLIS_REFUSALS)[number]>
  | ErrorOf<typeof StudentErrors.POLIS_SILENT>
  | ErrorOf<typeof StreamErrors.POLIS_PENDING>
  | CoreError;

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
