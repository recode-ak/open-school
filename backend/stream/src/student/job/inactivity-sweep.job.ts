import {
  IdleSweepTime,
  InactivitySweepJobDef,
  SchoolDay,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentIdleFacts,
} from '@o-scl/domain/stream';
import { ok, type Timestamp } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps } from '../../stream.module';

/** Одна запись обхода: поток, если есть, и миг, на который решают. */
type Visit = {
  readonly student: StudentAr;
  readonly stream: StreamAr | undefined;
  readonly at: Timestamp;
};

/**
 * Обход простоя: что делать с записью, решает `StudentAr`; Job отбирает
 * записи и фиксирует решение — запись «перестал учиться», когда пора
 * (`lapseDue` → `beginLapse`, через polis — `StudentPolisAct`), иначе отметки и предупреждения
 * (`noticeInactivity`; день школы — для последнего дня кончившейся паузы).
 * Системная запись — шаг обхода, отдельного UC нет.
 * Факты — по потоку записи (`StudentIdleFacts`): потоки читаются одним
 * запросом на обход, поток не найден — простой не идёт. События уходят из
 * UoW записи. Дела людей — до записи: polis молчит — отметок нет, и следующий
 * прогон решит заново на тот же миг.
 */
export class InactivitySweepJob extends JobFromDef<
  typeof InactivitySweepJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(InactivitySweepJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = new IdleSweepTime(this.now()).slot();
    if (at === undefined) return { processed: 0, failed: 0 };
    const studying = await this.resolve.students.findStudying();
    const streamIds = [...new Set(studying.map((s) => s.view().streamId))];
    const streams = new Map(
      (await this.resolve.streams.findByIds(streamIds)).map((stream) => [
        stream.uuid,
        stream,
      ]),
    );
    const streamOf = (it: StudentAr) => streams.get(it.view().streamId);
    // Начатых ждёт polis: простой решится, когда действие доведут
    const free = studying.filter(
      (it) => it.begun() === undefined && streamOf(it)?.begun() === undefined,
    );
    const total = { processed: 0, failed: 0 };
    for (const student of free) {
      const visit = { student, stream: streamOf(student), at };
      const { processed, failed } = await this.visit(visit, job);
      total.processed += processed;
      total.failed += failed;
    }
    return total;
  }

  /**
   * Очередь `tasks` — на одну запись, снаружи её единицы работы: человек не ждёт
   * весь обход. Запись или поток сменились, пока ждали её, — решит следующий
   * прогон.
   */
  private visit(visit: Visit, job: JobRun): Promise<JobReport> {
    return this.resolve.taskTurns.run('tasks', async () => {
      const list = (await this.isFresh(visit)) ? [visit] : [];
      return job.forEach(list, (it, uow) => this.notice(it, uow, job));
    });
  }

  private async isFresh({ student, stream }: Visit): Promise<boolean> {
    const { students, streams } = this.resolve;
    const marks = [...(await students.marks()), ...(await streams.marks())];
    const versions = new Map(marks.map((it) => [it.uuid, it.version]));
    return [student, stream].every(
      (it) => it === undefined || versions.get(it.uuid) === it.version,
    );
  }

  private async notice(
    { student, stream, at }: Visit,
    uow: UnitOfWork,
    { trace }: JobRun,
  ) {
    if (stream === undefined) return ok();
    const facts = StudentIdleFacts.of(stream, student);
    const port = { op: this, deps: this.resolve, caller: this.caller, trace };
    if (student.lapseDue(at, facts)) {
      const act = new StudentPolisAct({
        ...port,
        createUow: () => this.createUow(trace),
      });
      const polis = await act.open(stream);
      if (!polis.ok) return polis;
      const begun = student.beginLapse(this.now(), facts);
      if (!begun.ok) return begun;
      return act.perform({ stream, student, polis: polis.value }, uow);
    }
    if (!student.needsInactivityNotice(at, facts)) return ok();
    const before = student.copy();
    const noticed = student.noticeInactivity(
      at,
      facts,
      new SchoolDay(this.resolve.schoolZone),
    );
    if (!noticed.ok) return noticed;
    const move = { stream, before, after: student, by: undefined };
    const followed = await new StudentCommandTasks(port).follow(move);
    if (!followed.ok) return followed;
    uow.register(student, this.resolve.students);
    return ok();
  }
}
