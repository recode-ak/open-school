import type { PastIds, PastNow, PastStep } from '@o-scl/be-stream';
import {
  AddParticipantUcDef,
  EndParticipationUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  PolisErrors,
  PolisModuleDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
  ProjectErrors,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { CoreErrors, ok, type Result } from 'dmg-core';
import type { ScriptApp, UcRejection } from '../_app';
import type { PastSchool } from './polis-past.types';

const NAME = 'polis-past';
/** Сколько polis держит запрос в очереди: раньше исход неизвестен. */
const QUEUE_MS = 10_000;
const TRIES = 3;

/** Отказы, которыми polis отвечает на уже сделанное с теми же id. */
const DONE: readonly string[] = [
  PolisErrors.ID_TAKEN.code,
  PolisErrors.PERIOD_ID_TAKEN.code,
  PolisErrors.PERIOD_ENDED.code,
  PolisErrors.OUTCOME_SAME.code,
  ProjectErrors.ID_TAKEN.code,
];

/** Чтение polis и запись шагов переноса; `wait` — пауза перед повтором. */
export class PolisLink {
  constructor(
    private readonly app: ScriptApp,
    private readonly wait: (ms: number) => Promise<void>,
  ) {}

  /** Что о потоке знает polis; `undefined` — потока там нет. */
  async read({
    polisId,
    projectId,
  }: PastIds): Promise<Result<PastNow | undefined, UcRejection>> {
    const polis = await this.app.run(PolisModuleDef, GetPolisUcDef, {
      polisId,
    });
    if (!polis.ok) {
      const isAbsent = polis.error.code === PolisErrors.NOT_FOUND.code;
      return isAbsent ? ok(undefined) : polis;
    }
    const people = await this.app.run(PolisModuleDef, GetParticipantsUcDef, {
      polisId,
    });
    if (!people.ok) return people;
    const project = await this.app.run(ProjectsModuleDef, GetProjectUcDef, {
      projectId,
    });
    if (!project.ok && project.error.code !== ProjectErrors.NOT_FOUND.code) {
      return project;
    }
    return ok({
      polis: polis.value,
      participants: people.value.participants,
      ...(project.ok && { project: project.value }),
    });
  }

  /** Полис школы: название и у кого в нём голос. */
  async school(polisId: string): Promise<Result<PastSchool, UcRejection>> {
    const polis = await this.app.run(PolisModuleDef, GetPolisUcDef, {
      polisId,
    });
    if (!polis.ok) return polis;
    const voiced = polis.value.members.filter((it) => it.voiceSince);
    return ok({
      name: polis.value.name,
      voices: new Set(voiced.map(({ person }) => person.personId)),
    });
  }

  /** Шаг; сделанный прежней попыткой — удача, молчание — ещё две попытки. */
  async perform(step: PastStep): Promise<Result<unknown, UcRejection>> {
    let res = await this.send(step);
    for (let i = 1; i < TRIES; i++) {
      if (res.ok || res.error.code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
        break;
      }
      await this.wait(QUEUE_MS);
      res = await this.send(step);
    }
    return !res.ok && PolisLink.isDone(res.error) ? ok(undefined) : res;
  }

  private static isDone({ code, payload }: UcRejection): boolean {
    if (DONE.includes(code)) return true;
    if (code !== ProjectErrors.CLOSED.code) return false;
    return (payload as { state?: string } | undefined)?.state === 'completed';
  }

  private send(step: PastStep): Promise<Result<unknown, UcRejection>> {
    const { app } = this;
    switch (step.name) {
      case 'foundPolis':
        return app.run(PolisModuleDef, FoundPolisUcDef, step.input);
      case 'createProject':
        return app.run(ProjectsModuleDef, CreateProjectUcDef, step.input);
      case 'completeProject':
        return app.run(ProjectsModuleDef, CompleteProjectUcDef, step.input);
      case 'addParticipant':
        return app.runAsApp(
          NAME,
          PolisModuleDef,
          AddParticipantUcDef,
          step.input,
        );
      case 'endParticipation':
        return app.runAsApp(
          NAME,
          PolisModuleDef,
          EndParticipationUcDef,
          step.input,
        );
      case 'setOutcome':
        return app.runAsApp(NAME, PolisModuleDef, SetOutcomeUcDef, step.input);
      default:
        throw new Error(`перенос такого шага не делает: ${step.name}`);
    }
  }
}
