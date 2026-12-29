import { polisSource, TASK_SYNCS } from '@o-scl/assembly';
import { PolisModuleDef } from '@o-scl/domain/polis/contract';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { ScriptApp } from '../_app';
import { warnOnlyLogger } from '../_course-client';
import type { PlanAddress } from '../plan-file';
import { PolisRecorder } from './polis-recorder';
import type { WaitingTasks } from './tasks-move.types';

/**
 * Чего школа ждёт сейчас. Считают те же пять заданий, что сверяют дела у бота,
 * поэтому первая сверка после запуска увидит то же самое.
 */
export class SchoolWaiting {
  constructor(
    private readonly dbDir: string,
    private readonly address: PlanAddress,
  ) {}

  async read(): Promise<WaitingTasks> {
    const { polisUrl, schoolPolisId } = this.address;
    const modules = [ProjectsModuleDef, PolisModuleDef];
    const recorder = new PolisRecorder(polisUrl, modules);
    try {
      const app = await ScriptApp.create({
        dbDir: this.dbDir,
        logger: warnOnlyLogger,
        openPolis: polisSource(recorder.url),
        schoolPolisId,
      });
      const problems: string[] = [];
      for (const [module, job] of TASK_SYNCS) {
        const res = await app.runJob(module, job);
        if (!res.ok) problems.push(`${job.name}: ${res.error.code}`);
        else if (res.value.failed > 0) {
          problems.push(`${job.name}: отказов ${res.value.failed}`);
        }
      }
      const wrote = recorder.refused.map(
        (it) => `${it}: сверка хотела записать иное, чем список`,
      );
      return { lists: recorder.syncs, problems: [...problems, ...wrote] };
    } finally {
      await recorder.stop();
    }
  }
}
