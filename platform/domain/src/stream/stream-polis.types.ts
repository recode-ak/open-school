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
  AddGoalUcDef,
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
  OpenAppTaskUcDef,
  StartGoalUcDef,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import type { InputOf, OutputOf } from 'dmg-core';
import type { StudentStay, StudyLinks } from './student/student.state';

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

/** Чья учёба и что из неё есть в polis, когда шаг сделан. */
export type StudyMark = {
  readonly studentId: string;
  readonly links: StudyLinks;
};

/**
 * Шаг: операция polis, её вход и от чьего имени; `by` нет — приложение само.
 * `study` — только у шагов учёбы: polis отказал после решающего шага — такой
 * пропускают, а не останавливают на нём действие. `task` — у шагов чужих дел
 * («Поставить итог»…): так же, но пропускается один шаг, а решающим он не
 * бывает, хоть имя и то же.
 */
type Step<Name extends string, Input> = {
  readonly name: Name;
  readonly input: Input;
  readonly by?: string;
  readonly study?: StudyMark;
  readonly task?: true;
};

export type StreamPolisStep =
  | Step<'foundPolis', InputOf<typeof FoundPolisUcDef>>
  | Step<'createProject', InputOf<typeof CreateProjectUcDef>>
  | Step<'addGoal', InputOf<typeof AddGoalUcDef>>
  | Step<'startGoal', InputOf<typeof StartGoalUcDef>>
  | Step<'enterPolis', InputOf<typeof EnterPolisUcDef>>
  | Step<'openEnrollment', InputOf<typeof OpenEnrollmentUcDef>>
  | Step<'joinPolis', InputOf<typeof JoinPolisUcDef>>
  | Step<'addParticipant', InputOf<typeof AddParticipantUcDef>>
  | Step<'leaveParticipation', InputOf<typeof LeaveParticipationUcDef>>
  | Step<'endParticipation', InputOf<typeof EndParticipationUcDef>>
  | Step<'closeEnrollment', InputOf<typeof CloseEnrollmentUcDef>>
  | Step<'setOutcome', InputOf<typeof SetOutcomeUcDef>>
  | Step<'completeProject', InputOf<typeof CompleteProjectUcDef>>
  | Step<'stopProject', InputOf<typeof StopProjectUcDef>>
  | Step<'openAppTask', InputOf<typeof OpenAppTaskUcDef>>
  | Step<'closeAppTask', InputOf<typeof CloseAppTaskUcDef>>;

/**
 * Действие потока или студента в polis. Записан решающий шаг — действие
 * состоялось: шаги после него досылают, а не отменяют. `decisive` — первый шаг
 * с этим именем; нет такого среди шагов — действие состоялось без polis.
 */
export type StreamPolisPlan = {
  readonly steps: readonly StreamPolisStep[];
  readonly decisive: StreamPolisStep['name'];
};
