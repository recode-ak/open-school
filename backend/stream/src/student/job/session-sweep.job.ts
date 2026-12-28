import {
  SessionSweepJobDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/**
 * Обход открытых занятий: что пора сделать с занятием (напомнить или закрыть
 * по таймеру), решает `StudentAr`; Job отбирает записи вопросом
 * `hasOpenSession()` и фиксирует их в UoW. События уходят из UoW записи.
 */
export class SessionSweepJob extends JobFromDef<
  typeof SessionSweepJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SessionSweepJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const opened = await this.resolve.students.findWithOpenSession();
    // Начатую ждёт polis: занятие подождёт её
    const free = opened.filter((it) => it.begun() === undefined);
    return job.forEach(free, (student, uow) => this.tick(student, uow));
  }

  private async tick(student: StudentAr, uow: UnitOfWork) {
    const at = this.now();
    if (!student.needsSessionTick(at)) return ok();
    const ticked = student.tickSession(at);
    if (!ticked.ok) return ticked;
    uow.register(student, this.resolve.students);
    return ok();
  }
}
