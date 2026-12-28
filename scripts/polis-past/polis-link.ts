import {
  type PastIds,
  type PastNow,
  type PastStep,
  type StepsOutcome,
  StreamPolisReader,
  StreamPolisSteps,
} from '@o-scl/be-stream';
import {
  GetParticipantsUcDef,
  GetPolisUcDef,
  PolisErrors,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  GetProjectUcDef,
  ProjectErrors,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { type AnyModuleDef, ok, type Result, SystemCaller } from 'dmg-core';
import type { ScriptApp, UcRejection } from '../_app';
import type { PastSchool } from './polis-past.types';

/** Кто пишет то, автора чего школа не помнит. */
const APP = new SystemCaller({
  kind: 'app',
  module: 'scripts',
  name: 'polis-past',
});
/** Сколько polis держит запрос в очереди: раньше исход неизвестен. */
const QUEUE_MS = 10_000;
const TRIES = 3;

/** Чтение polis и запись шагов переноса; `wait` — пауза перед повтором. */
export class PolisLink {
  private readonly steps: StreamPolisSteps;

  constructor(
    private readonly app: ScriptApp,
    private readonly wait: (ms: number) => Promise<void>,
  ) {
    this.steps = new StreamPolisSteps((uc, input, caller) => {
      const isProject = ProjectsModuleDef.useCases.some((it) => it === uc);
      const module: AnyModuleDef = isProject
        ? ProjectsModuleDef
        : PolisModuleDef;
      return app.runFrom(caller ?? APP, module, uc, input);
    });
  }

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

  /** Чтение вторых половин — тем же классом, каким их читает бот. */
  reader(schoolPolisId: string): StreamPolisReader {
    return new StreamPolisReader(
      this.app.facadesOf(PolisModuleDef),
      schoolPolisId,
    );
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
  async perform(step: PastStep): Promise<StepsOutcome> {
    let res = await this.steps.perform([step], APP);
    for (let i = 1; i < TRIES && res.kind === 'silent'; i++) {
      await this.wait(QUEUE_MS);
      res = await this.steps.perform([step], APP);
    }
    return res;
  }
}
