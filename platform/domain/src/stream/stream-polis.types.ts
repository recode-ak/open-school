import type {
  AddParticipantUcDef,
  CloseEnrollmentUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  OpenEnrollmentUcDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import type {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
} from '@o-scl/domain/projects/contract';
import type { InputOf, OutputOf } from 'dmg-core';
import type { StudentStay } from './student/student.state';

/** Id потока в polis: считаются из id школы, поэтому повтор шага безопасен. */
export type StreamPolisIds = {
  /** Полис U7 School — внутри него стоят полисы потоков. */
  readonly parentId: string;
  readonly polisId: string;
  readonly projectId: string;
  /** Id периода участия записи `studentId`. */
  periodId(studentId: string, stay: StudentStay): string;
};

type PolisNow = OutputOf<typeof GetPolisUcDef>;

/** Что о потоке знает polis сейчас. */
export type StreamPolisNow = {
  readonly polis: Pick<PolisNow, 'enrollmentOpen' | 'closed'> & {
    readonly members: readonly Pick<
      PolisNow['members'][number],
      'person' | 'organizerSince'
    >[];
  };
  readonly participants: OutputOf<typeof GetParticipantsUcDef>['participants'];
  /** Нет — полис заведён, а проект ещё нет. */
  readonly project?: Pick<OutputOf<typeof GetProjectUcDef>, 'state'>;
};

/** Шаг: операция polis, её вход и от чьего имени; `by` нет — приложение само. */
type Step<Name extends string, Input> = {
  readonly name: Name;
  readonly input: Input;
  readonly by?: string;
};

export type StreamPolisStep =
  | Step<'foundPolis', InputOf<typeof FoundPolisUcDef>>
  | Step<'createProject', InputOf<typeof CreateProjectUcDef>>
  | Step<'enterPolis', InputOf<typeof EnterPolisUcDef>>
  | Step<'openEnrollment', InputOf<typeof OpenEnrollmentUcDef>>
  | Step<'joinPolis', InputOf<typeof JoinPolisUcDef>>
  | Step<'addParticipant', InputOf<typeof AddParticipantUcDef>>
  | Step<'leaveParticipation', InputOf<typeof LeaveParticipationUcDef>>
  | Step<'endParticipation', InputOf<typeof EndParticipationUcDef>>
  | Step<'closeEnrollment', InputOf<typeof CloseEnrollmentUcDef>>
  | Step<'setOutcome', InputOf<typeof SetOutcomeUcDef>>
  | Step<'completeProject', InputOf<typeof CompleteProjectUcDef>>;

/**
 * Действие с потоком в polis. Записан решающий шаг — действие состоялось: шаги
 * после него досылают, а не отменяют.
 */
export type StreamPolisAct = {
  readonly steps: readonly StreamPolisStep[];
  readonly decisive: StreamPolisStep['name'];
};

/**
 * Расхождение, которое сверка сама не закрывает:
 * - `no_number`, `same_number` — у потока нет номера или он повторён;
 * - `past_stream`, `past_period`, `past_outcome` — случилось до того, как школа
 *   стала помнить периоды и авторов: пишет команда переноса;
 * - `foreign_participant`, `foreign_period`, `foreign_outcome` — есть в polis,
 *   нет в школе;
 * - `gone_in_polis` — в школе учится, в polis участие закончено, или закончено
 *   позже, чем человек вернулся в школе;
 * - `became_member` — в polis принят в члены, участником его не завести;
 * - `closed_in_polis` — полис или проект закрыт, а поток в школе не завершён.
 */
export type StreamPolisGap = {
  readonly kind:
    | 'no_number'
    | 'same_number'
    | 'past_stream'
    | 'past_period'
    | 'past_outcome'
    | 'foreign_participant'
    | 'foreign_period'
    | 'foreign_outcome'
    | 'gone_in_polis'
    | 'became_member'
    | 'closed_in_polis';
  /** О ком речь; нет — о потоке целиком. */
  readonly userId?: string;
};

/** Чем поток школы отличается от своего полиса. */
export type StreamPolisDiff = {
  readonly steps: readonly StreamPolisStep[];
  readonly gaps: readonly StreamPolisGap[];
};
