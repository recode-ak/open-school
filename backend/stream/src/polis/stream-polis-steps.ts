import {
  AddParticipantUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  PolisErrors,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import type { StreamPolisStep } from '@o-scl/domain/stream';
import {
  type Caller,
  CoreErrors,
  type DomainError,
  type Result,
  UserCaller,
} from 'dmg-core';
import type { CallPolis, StepsOutcome } from './stream-polis-steps.types';

/**
 * Отказ, который на повтор шага значит «уже сделано»: id периода и человек —
 * те же, что в первый раз.
 */
const ALREADY: Partial<Record<StreamPolisStep['name'], string>> = {
  enterPolis: PolisErrors.ORGANIZER_ALREADY.code,
  joinPolis: PolisErrors.PERIOD_ID_TAKEN.code,
  addParticipant: PolisErrors.PERIOD_ID_TAKEN.code,
  leaveParticipation: PolisErrors.PERIOD_ENDED.code,
  endParticipation: PolisErrors.PERIOD_ENDED.code,
  setOutcome: PolisErrors.OUTCOME_SAME.code,
};

/**
 * Выполняет шаги участия и исхода в polis по порядку и говорит, чем кончилось.
 * Что с этим делать, решает вызвавший: операция или разбор.
 *
 * @see ./stream-polis-steps.test.ts
 */
export class StreamPolisSteps {
  constructor(private readonly call: CallPolis) {}

  /** `app` — от чьего имени шаг без человека. */
  async perform(
    steps: readonly StreamPolisStep[],
    app: Caller,
  ): Promise<StepsOutcome> {
    for (const step of steps) {
      const { name: at } = step;
      const res = await this.step(step, app);
      if (res.ok || res.error.code === ALREADY[at]) continue;
      const { error } = res;
      const kind = StreamPolisSteps.isSilent(error) ? 'silent' : 'refused';
      return { kind, step: at, error };
    }
    return { kind: 'done' };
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
      default:
        // Недостижимо: действие студента шагов потока не даёт (`StudentPolisSteps`)
        throw new Error(`Шаг ${step.name} — не действие студента`);
    }
  }
}
