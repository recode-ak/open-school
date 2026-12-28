import { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import {
  AddParticipantUcDef,
  CloseEnrollmentUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  OpenEnrollmentUcDef,
  PolisErrors,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
  ProjectErrors,
} from '@o-scl/domain/projects/contract';
import {
  type StreamAr,
  type StreamModuleDef,
  StreamNumbersDqs,
  StreamPolisDcs,
  type StreamPolisDiff,
  StreamPolisName,
  type StreamPolisNow,
  type StreamPolisStep,
  type StudentAr,
  SyncStreamPolisesJobDef,
} from '@o-scl/domain/stream';
import {
  CoreErrors,
  type DomainError,
  ok,
  type Result,
  UserCaller,
} from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { PolisSyncWatch } from '../../polis/polis-sync-watch';
import { PolisUnavailable } from '../../polis/polis-unavailable';
import type { SchoolPolis } from '../../polis/school-polis.types';
import type { StreamDeps } from '../../stream.module';

const isSilent = ({ code }: DomainError) =>
  code === CoreErrors.SERVICE_UNAVAILABLE.code;

/** Что стало с потоком: сошёлся, polis отказал или замолчал. */
type Outcome = 'same' | 'moved' | 'refused' | 'silent';

/**
 * Сверка потоков школы с polis. Что досылать, решает `StreamPolisDcs`; здесь —
 * чтение polis и выполнение шагов по порядку. Отказ шага останавливает только
 * свой поток, молчание polis кончает прогон: остальным он тоже не ответит, а
 * задания школы ждут друг друга.
 *
 * @see ./sync-stream-polises.job.test.ts
 */
export class SyncStreamPolisesJob extends JobFromDef<
  typeof SyncStreamPolisesJobDef,
  StreamDeps
> {
  private readonly watch: PolisSyncWatch;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStreamPolisesJobDef, deps, module);
    this.watch = new PolisSyncWatch(this.def.name, deps.app.logger);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { polis, schoolId } = this.resolve;
    const at = this.now();
    const streams = await this.resolve.streams.findAll({ schoolId });
    const numbers = new StreamNumbersDqs(streams);
    const open = streams.filter((stream) => {
      const gap = numbers.gapOf(stream);
      if (gap !== undefined) this.watch.report(stream, [gap]);
      return gap === undefined && !this.watch.isSettled(stream, at);
    });
    const records = await this.records(open);
    if (records === undefined) {
      this.watch.silent(at);
      return { processed: 0, failed: 1 };
    }
    const { students, begun } = records;
    // Начатое действие доводит разбор: сверка ответила бы за него иначе
    const due = open.filter(
      ({ uuid }) => !begun.some(({ streamId }) => streamId === uuid),
    );

    let processed = 0;
    let failed = 0;
    for (const stream of due) {
      const own = students.filter((it) => it.belongsToStream(stream.uuid));
      const outcome = await this.sync(stream, own, polis, job);
      if (outcome === 'silent') {
        this.watch.silent(at);
        return { processed, failed: failed + 1 };
      }
      if (outcome === 'same') this.watch.settle(stream, at);
      if (outcome === 'moved') processed++;
      if (outcome === 'refused') failed++;
    }
    // Не после каждого потока: чтения бывают живы, когда запись молчит.
    if (due.length > 0) this.watch.answered();
    return { processed, failed };
  }

  /** Записи потоков; `undefined` — polis лежит: участие не прочитать. */
  private async records(streams: readonly StreamAr[]) {
    const { students } = this.resolve;
    try {
      return {
        students: await students.findByStreams(streams.map((it) => it.uuid)),
        begun: (await students.marks()).filter(
          ({ calledAt }) => calledAt !== undefined,
        ),
      };
    } catch (error) {
      if (error instanceof PolisUnavailable) return undefined;
      throw error;
    }
  }

  private async sync(
    stream: StreamAr,
    students: readonly StudentAr[],
    polis: SchoolPolis,
    { trace }: JobRun,
  ): Promise<Outcome> {
    const diff = await this.diff(stream, students, polis, trace);
    if (!diff.ok) {
      if (isSilent(diff.error)) return 'silent';
      this.watch.report(stream, [], { step: 'чтение', error: diff.error });
      return 'refused';
    }
    const { steps, gaps } = diff.value;
    for (const step of steps) {
      const res = await this.perform(step, trace);
      if (res.ok) continue;
      if (isSilent(res.error)) return 'silent';
      this.watch.report(stream, gaps, { step: step.name, error: res.error });
      return 'refused';
    }
    this.watch.report(stream, gaps);
    return steps.length === 0 ? 'same' : 'moved';
  }

  private async diff(
    stream: StreamAr,
    students: readonly StudentAr[],
    polis: SchoolPolis,
    trace: Trace,
  ): Promise<Result<StreamPolisDiff, DomainError>> {
    const ids = new DerivedPolisIds(polis.id, stream.uuid);
    const now = await this.read(ids, trace);
    if (!now.ok) return now;
    let name = '';
    if (now.value?.project === undefined) {
      const module = await this.call(
        GetModuleTitleUcDef,
        { moduleId: stream.moduleId() },
        this.caller,
        trace,
      );
      if (!module.ok) return module;
      const { title } = module.value;
      const number = stream.number() ?? 0;
      name = new StreamPolisName(polis.namePrefix, title, number).text();
    }
    const source = { stream, students, ids, name };
    return ok(new StreamPolisDcs(source, now.value).diff());
  }

  /** Что о потоке знает polis; `undefined` — потока там ещё нет. */
  private async read(
    { polisId, projectId }: DerivedPolisIds,
    trace: Trace,
  ): Promise<Result<StreamPolisNow | undefined, DomainError>> {
    const { caller } = this;
    const polis = await this.call(GetPolisUcDef, { polisId }, caller, trace);
    if (!polis.ok) {
      return polis.error.code === PolisErrors.NOT_FOUND.code
        ? ok(undefined)
        : polis;
    }
    const people = await this.call(
      GetParticipantsUcDef,
      { polisId },
      caller,
      trace,
    );
    if (!people.ok) return people;
    const project = await this.call(
      GetProjectUcDef,
      { projectId },
      caller,
      trace,
    );
    const isAbsent =
      !project.ok && project.error.code === ProjectErrors.NOT_FOUND.code;
    if (!project.ok && !isAbsent) return project;
    return ok({
      polis: polis.value,
      participants: people.value.participants,
      ...(project.ok && { project: project.value }),
    });
  }

  private perform(
    step: StreamPolisStep,
    trace: Trace,
  ): Promise<Result<unknown, DomainError>> {
    const caller =
      step.by === undefined ? this.caller : new UserCaller({ uuid: step.by });
    switch (step.name) {
      case 'foundPolis':
        return this.call(FoundPolisUcDef, step.input, caller, trace);
      case 'createProject':
        return this.call(CreateProjectUcDef, step.input, caller, trace);
      case 'enterPolis':
        return this.call(EnterPolisUcDef, step.input, caller, trace);
      case 'openEnrollment':
        return this.call(OpenEnrollmentUcDef, step.input, caller, trace);
      case 'joinPolis':
        return this.call(JoinPolisUcDef, step.input, caller, trace);
      case 'addParticipant':
        return this.call(AddParticipantUcDef, step.input, caller, trace);
      case 'leaveParticipation':
        return this.call(LeaveParticipationUcDef, step.input, caller, trace);
      case 'endParticipation':
        return this.call(EndParticipationUcDef, step.input, caller, trace);
      case 'closeEnrollment':
        return this.call(CloseEnrollmentUcDef, step.input, caller, trace);
      case 'setOutcome':
        return this.call(SetOutcomeUcDef, step.input, caller, trace);
      case 'completeProject':
        return this.call(CompleteProjectUcDef, step.input, caller, trace);
    }
  }
}
