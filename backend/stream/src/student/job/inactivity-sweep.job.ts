import {
  InactivitySweepJobDef,
  SchoolDay,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentIdleFacts,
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
 * Обход простоя: что делать с записью, решает `StudentAr`; Job отбирает
 * записи и фиксирует решение — запись «перестал учиться», когда пора
 * (`lapseDue` → `recordLapse`), иначе отметки и предупреждения
 * (`noticeInactivity`; день школы — для последнего дня кончившейся паузы).
 * Системная запись — шаг обхода, отдельного UC нет.
 * Факты — по потоку записи (`StudentIdleFacts`): потоки читаются одним
 * запросом на обход, поток не найден — простой не идёт. События уходят из
 * UoW записи.
 */
export class InactivitySweepJob extends JobFromDef<
  typeof InactivitySweepJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(InactivitySweepJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const studying = await this.resolve.students.findStudying();
    const streamIds = [...new Set(studying.map((s) => s.view().streamId))];
    const streams = new Map(
      (await this.resolve.streams.findByIds(streamIds)).map((stream) => [
        stream.uuid,
        stream,
      ]),
    );
    return job.forEach(studying, (student, uow) =>
      this.notice(student, streams.get(student.view().streamId), uow),
    );
  }

  private async notice(
    student: StudentAr,
    stream: StreamAr | undefined,
    uow: UnitOfWork,
  ) {
    const at = this.now();
    const facts = StudentIdleFacts.of(stream, student);
    if (student.lapseDue(at, facts)) {
      const recorded = student.recordLapse(at, facts);
      if (!recorded.ok) return recorded;
    } else {
      if (!student.needsInactivityNotice(at, facts)) return ok();
      const noticed = student.noticeInactivity(
        at,
        facts,
        new SchoolDay(this.resolve.schoolZone),
      );
      if (!noticed.ok) return noticed;
    }
    uow.register(student, this.resolve.students);
    return ok();
  }
}
