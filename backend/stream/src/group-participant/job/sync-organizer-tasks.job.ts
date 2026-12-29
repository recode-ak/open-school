import {
  type AppTask,
  AppTaskList,
  AppTaskSyncer,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  GroupParticipantTasks,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { GroupFactsCollector } from '../group-facts.collector';

/**
 * Сверка дел организаторов по группе студентов с polis, шаг — вид: отказ одного
 * не держит другой. Очередь `tasks` взята до чтения участников и до ответа:
 * иначе заявку решат между ними, а список вернёт её организаторам.
 *
 * @see ./sync-organizer-tasks.job.test.ts
 */
export class SyncOrganizerTasksJob extends JobFromDef<
  typeof SyncOrganizerTasksJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncOrganizerTasksJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    const { taskTurns } = this.resolve;
    return taskTurns.run('tasks', async () => {
      const tasks = await this.waiting();
      const { groupJoinRequest, groupOutsider } = STREAM_TASK_KINDS;
      const lists = [groupJoinRequest, groupOutsider].map((kind) =>
        AppTaskList.ofKind(kind, tasks),
      );
      const syncer = this.syncer(job.trace);
      return job.forEach(lists, (list) => syncer.run(list, this.now()));
    });
  }

  /** Каждый вид — из своей выборки: человек бывает в обеих сразу. */
  private async waiting(): Promise<AppTask[]> {
    const { participants, polis, school } = this.resolve;
    const collector = new GroupFactsCollector(this.resolve);
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const requests = await participants.findPendingRequests();
    const outsiders = await collector.outsiderCandidates();
    return [
      ...requests.flatMap((participant) => rule.request(participant)),
      ...outsiders.flatMap((candidate) => rule.outsider(candidate)),
    ];
  }

  private syncer(trace: Trace): AppTaskSyncer {
    const { caller } = this;
    return new AppTaskSyncer({
      list: (kind) =>
        this.call(ListAppTasksUcDef, { app: SCHOOL_APP, kind }, caller, trace),
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      sync: (input) => this.call(SyncAppTasksUcDef, input, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    });
  }
}
