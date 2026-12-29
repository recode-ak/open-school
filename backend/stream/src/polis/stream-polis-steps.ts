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
  AddGoalUcDef,
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  OpenAppTaskUcDef,
  ProjectErrors,
  StartGoalUcDef,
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
import { RetryLog } from './retry-log';
import type {
  CallPolis,
  SkippedSteps,
  StepsMode,
  StepsOutcome,
} from './stream-polis-steps.types';
import { UnknownRefusal } from './unknown-refusal';

/**
 * Отказ, который на повтор шага значит «уже сделано»: id полиса, проекта,
 * периода и человек — те же, что в первый раз. `undefined` — повтор polis
 * принимает сам, и любой отказ — отказ.
 */
const ALREADY: Record<StreamPolisStep['name'], string | undefined> = {
  foundPolis: PolisErrors.ID_TAKEN.code,
  createProject: ProjectErrors.ID_TAKEN.code,
  addGoal: ProjectErrors.ID_TAKEN.code,
  // У `startGoal` этот отказ бывает, только когда цель уже в работе или сдана
  startGoal: ProjectErrors.GOAL_WRONG_STATE.code,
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

/** Сколько имён пробовать цели учёбы: столько тёзок в одном потоке не бывает. */
const NAMES_LIMIT = 50;

/**
 * Выполняет шаги действия в polis по порядку и говорит, чем кончилось.
 * Что с этим делать, решает вызвавший: операция или разбор.
 *
 * @see ./stream-polis-steps.test.ts
 */
export class StreamPolisSteps {
  constructor(private readonly call: CallPolis) {}

  /**
   * `app` — от чьего имени шаг без человека.
   *
   * После решающего отказ на шаге учёбы или дела действие не держит: повтор получил бы
   * его же, и запись осталась бы «начатой» навсегда. Так же — сбой polis, если
   * он держится давно (`skipsFaults`). Недоступный polis ждут сколько угодно.
   * Пропущенное пробует следующий переход студента, но цель, закрытую в polis
   * руками, откажет и ему (D-DEBT-70). Дело поправит часовая сверка вида.
   */
  async perform(
    steps: readonly StreamPolisStep[],
    app: Caller,
    { decisive = steps.at(-1)?.name, skipsFaults = false }: StepsMode = {},
  ): Promise<StepsOutcome> {
    const isDecisive = StreamPolisSteps.decisive(decisive);
    let isDecided = decisive !== undefined && !steps.some(isDecisive);
    const skipped: SkippedSteps[] = [];
    for (const [i, step] of steps.entries()) {
      if (skipped.some((it) => it.steps.includes(step))) continue;
      const { name: at, study, task } = step;
      const isExtra = study !== undefined || task === true;
      const res = await this.send(step, app);
      if (res.ok || StreamPolisSteps.isAlready(step, res.error)) {
        isDecided ||= isDecisive(step);
        continue;
      }
      const { error } = res;
      const isFault = error.code === CoreErrors.SERVER_INTERNAL.code;
      const isSilent =
        StreamPolisSteps.isSilent(error) &&
        !(isExtra && isDecided && isFault && skipsFaults);
      if (isExtra && isDecided && !isSilent && RetryLog.isSettled(error)) {
        // Урок открывают и в не начатом проекте
        const rest =
          study && at !== 'startGoal'
            ? steps
                .slice(i)
                .filter((it) => it.study?.studentId === study.studentId)
            : [step];
        skipped.push({ steps: rest, error });
        continue;
      }
      const kind = isSilent ? 'silent' : 'refused';
      const passed = steps.slice(0, i);
      return { kind, step: at, isDecided, passed, error };
    }
    return skipped.length > 0 ? { kind: 'done', skipped } : { kind: 'done' };
  }

  /** Тот ли это шаг, с которым действие состоялось: дело людей им не бывает. */
  static decisive(name: StreamPolisStep['name'] | undefined) {
    return (step: StreamPolisStep): boolean =>
      step.name === name && step.task !== true;
  }

  /**
   * Имя цели учёбы занято — у тёзки или у прежней цели вернувшегося: пробуем
   * «(2)», «(3)». Второй цели повтор не заведёт: занятый id polis видит раньше
   * занятого имени.
   */
  private async send(
    step: StreamPolisStep,
    app: Caller,
  ): Promise<Result<unknown, DomainError>> {
    let res = await this.step(step, app);
    if (step.name !== 'createProject' && step.name !== 'addGoal') return res;
    if (step.study === undefined) return res;
    for (let n = 2; n <= NAMES_LIMIT; n++) {
      if (res.ok) return res;
      const code = UnknownRefusal.codeOf(res.error);
      if (code !== ProjectErrors.NAME_TAKEN.code) return res;
      res = await this.step(StreamPolisSteps.numbered(step, n), app);
    }
    return res;
  }

  private static numbered(
    step: Extract<StreamPolisStep, { name: 'createProject' | 'addGoal' }>,
    n: number,
  ): StreamPolisStep {
    const name = `${step.input.name} (${n})`;
    return step.name === 'addGoal'
      ? { ...step, input: { ...step.input, name } }
      : { ...step, input: { ...step.input, name } };
  }

  private static isAlready(
    { name, study }: StreamPolisStep,
    error: DomainError,
  ): boolean {
    const code = UnknownRefusal.codeOf(error);
    if (code !== ALREADY[name]) return false;
    // Отказ «закрыт» один на выполненный и остановленный проект; полей
    // незнакомого отказа не видно — чем закрыт, спросит разбор. Цель учёбы
    // закрыли иначе — закрывать всё равно нечего
    const { CLOSED } = ProjectErrors;
    return (
      code !== CLOSED.code ||
      study !== undefined ||
      CLOSED.restore(error.payload)?.payload.state === CLOSED_AS[name]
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
      case 'addGoal':
        return this.call(AddGoalUcDef, step.input, caller);
      case 'startGoal':
        return this.call(StartGoalUcDef, step.input, caller);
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
