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
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps } from '../../stream.module';

/**
 * Обход простоя: что делать с записью, решает `StudentAr`; Job отбирает
 * записи и фиксирует решение — запись «перестал учиться», когда пора
 * (`lapseDue` → `beginLapse`, через polis — `StudentPolisAct`), иначе отметки и предупреждения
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
    // Начатую ждёт polis: её простой решится, когда действие доведут
    const free = studying.filter((it) => it.begun() === undefined);
    return job.forEach(free, (student, uow) =>
      this.notice(student, streams.get(student.view().streamId), uow, job),
    );
  }

  private async notice(
    student: StudentAr,
    stream: StreamAr | undefined,
    uow: UnitOfWork,
    { trace }: JobRun,
  ) {
    const at = this.now();
    const facts = StudentIdleFacts.of(stream, student);
    if (stream !== undefined && student.lapseDue(at, facts)) {
      const act = this.act(trace);
      const polis = await act.open(stream);
      if (!polis.ok) return polis;
      const begun = student.beginLapse(at, facts);
      if (!begun.ok) return begun;
      const done = await act.perform({ stream, student, polis: polis.value });
      if (!done.ok) return done;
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

  private act(trace: Trace): StudentPolisAct {
    return new StudentPolisAct({
      deps: this.resolve,
      source: this.def.name,
      caller: this.caller,
      call: (def, input, by) => this.call(def, input, by, trace),
      createUow: () => this.createUow(trace),
      now: () => this.now(),
    });
  }
}
