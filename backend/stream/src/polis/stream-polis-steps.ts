import {
  AddParticipantUcDef,
  CloseEnrollmentUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  OpenEnrollmentUcDef,
  PolisErrors,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  OpenAppTaskUcDef,
  ProjectErrors,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import type { StreamPolisStep } from '@o-scl/domain/stream';
import {
  type Caller,
  CoreErrors,
  type DomainError,
  type Result,
  UserCaller,
} from 'dmg-core';
import type { CallPolis, StepsOutcome } from './stream-polis-steps.types';
import { UnknownRefusal } from './unknown-refusal';

/**
 * Отказ, который на повтор шага значит «уже сделано»: id полиса, проекта,
 * периода и человек — те же, что в первый раз. `undefined` — повтор polis
 * принимает сам, и любой отказ — отказ.
 */
const ALREADY: Record<StreamPolisStep['name'], string | undefined> = {
  foundPolis: PolisErrors.ID_TAKEN.code,
  createProject: ProjectErrors.ID_TAKEN.code,
  openEnrollment: PolisErrors.ENROLLMENT_OPEN.code,
  closeEnrollment: PolisErrors.ENROLLMENT_CLOSED.code,
  completeProject: ProjectErrors.CLOSED.code,
  stopProject: ProjectErrors.CLOSED.code,
  openAppTask: undefined,
  closeAppTask: undefined,
  enterPolis: PolisErrors.ORGANIZER_ALREADY.code,
  joinPolis: PolisErrors.PERIOD_ID_TAKEN.code,
  addParticipant: PolisErrors.PERIOD_ID_TAKEN.code,
  leaveParticipation: PolisErrors.PERIOD_ENDED.code,
  endParticipation: PolisErrors.PERIOD_ENDED.code,
  setOutcome: PolisErrors.OUTCOME_SAME.code,
};

/** Чем проект должен быть закрыт, чтобы «уже закрыт» значило «сделано». */
const CLOSED_AS: Partial<
  Record<StreamPolisStep['name'], 'completed' | 'stopped'>
> = {
  completeProject: 'completed',
  stopProject: 'stopped',
};

/**
 * Выполняет шаги действия в polis по порядку и говорит, чем кончилось.
 * Что с этим делать, решает вызвавший: операция или разбор.
 *
 * @see ./stream-polis-steps.test.ts
 */
export class StreamPolisSteps {
  constructor(private readonly call: CallPolis) {}

  /**
   * `app` — от чьего имени шаг без человека. `decisive` — шаг, с которым
   * действие состоялось; по умолчанию — последний. Такого шага среди `steps`
   * нет — действие уже состоялось.
   */
  async perform(
    steps: readonly StreamPolisStep[],
    app: Caller,
    decisive = steps.at(-1)?.name,
  ): Promise<StepsOutcome> {
    let isDecided =
      decisive !== undefined && !steps.some(({ name }) => name === decisive);
    for (const step of steps) {
      const { name: at } = step;
      const res = await this.step(step, app);
      if (res.ok || StreamPolisSteps.isAlready(at, res.error)) {
        isDecided ||= at === decisive;
        continue;
      }
      const { error } = res;
      const kind = StreamPolisSteps.isSilent(error) ? 'silent' : 'refused';
      return { kind, step: at, isDecided, error };
    }
    return { kind: 'done' };
  }

  private static isAlready(
    step: StreamPolisStep['name'],
    error: DomainError,
  ): boolean {
    const code = UnknownRefusal.codeOf(error);
    if (code !== ALREADY[step]) return false;
    // Отказ «закрыт» один на выполненный и остановленный проект; полей
    // незнакомого отказа не видно — чем закрыт, спросит разбор
    const { CLOSED } = ProjectErrors;
    return (
      code !== CLOSED.code ||
      CLOSED.restore(error.payload)?.payload.state === CLOSED_AS[step]
    );
  }

  /**
   * Ответа о самом действии нет. `service: 'user'` — ответ: polis не достучался
   * до сервиса людей и ничего не записал.
   */
  private static isSilent(error: DomainError): boolean {
    const { SERVER_INTERNAL, SERVICE_UNAVAILABLE } = CoreErrors;
    if (error.code === SERVER_INTERNAL.code) return true;
    if (error.code !== SERVICE_UNAVAILABLE.code) return false;
    const known = SERVICE_UNAVAILABLE.restore(error.payload);
    return known?.payload.service !== 'user';
  }

  private step(
    step: StreamPolisStep,
    app: Caller,
  ): Promise<Result<unknown, DomainError>> {
    const caller =
      step.by === undefined ? app : new UserCaller({ uuid: step.by });
    switch (step.name) {
      case 'enterPolis':
        return this.call(EnterPolisUcDef, step.input, caller);
      case 'joinPolis':
        return this.call(JoinPolisUcDef, step.input, caller);
      case 'addParticipant':
        return this.call(AddParticipantUcDef, step.input, caller);
      case 'leaveParticipation':
        return this.call(LeaveParticipationUcDef, step.input, caller);
      case 'endParticipation':
        return this.call(EndParticipationUcDef, step.input, caller);
      case 'setOutcome':
        return this.call(SetOutcomeUcDef, step.input, caller);
      case 'foundPolis':
        return this.call(FoundPolisUcDef, step.input, caller);
      case 'createProject':
        return this.call(CreateProjectUcDef, step.input, caller);
      case 'openEnrollment':
        return this.call(OpenEnrollmentUcDef, step.input, caller);
      case 'closeEnrollment':
        return this.call(CloseEnrollmentUcDef, step.input, caller);
      case 'completeProject':
        return this.call(CompleteProjectUcDef, step.input, caller);
      case 'stopProject':
        return this.call(StopProjectUcDef, step.input, caller);
      case 'openAppTask':
        return this.call(OpenAppTaskUcDef, step.input, caller);
      case 'closeAppTask':
        return this.call(CloseAppTaskUcDef, step.input, caller);
    }
  }
}
