import {
  GroupOutsidersDqs,
  type GroupParticipantAr,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type Timestamp } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { GroupFactsCollector } from '../group-facts.collector';

/** Задача, которая ждёт решения организатора (без исполнителей — они общие). */
type Item = {
  key: string;
  refs: { participantId: string; userId: string };
  since?: Timestamp;
};

/** Задачи одного вида: что сейчас ждёт решения организатора. */
type Sync = {
  readonly kind: string;
  readonly items: Item[];
};

/**
 * Сверка «Моих задач» организаторов: ждущие заявки — репозиторий, участники
 * без основания — `GroupOutsidersDqs` над кандидатами сборщика; решение, что
 * открыть и закрыть, — у модуля задач (`syncTasks`). Организаторы школы —
 * исполнители каждой задачи. Списки собираются один раз до вызовов; вид —
 * шаг `forEach`: отказ одного не останавливает другой.
 * Пустой список тоже сверяется — так закрываются задачи, которые больше не ждут.
 *
 * @see group-participant/job/sync-organizer-tasks.job.test.ts
 */
export class SyncOrganizerTasksJob extends JobFromDef<
  typeof SyncOrganizerTasksJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncOrganizerTasksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const executorIds = [...this.resolve.school.organizerIds()];
    const requests = await this.resolve.participants.findPendingRequests();
    const outsiders = new GroupOutsidersDqs(
      await new GroupFactsCollector(this.resolve).outsiderCandidates(),
    ).outsiders();
    const syncs: readonly Sync[] = [
      {
        kind: STREAM_TASK_KINDS.groupJoinRequest,
        items: requests.map((p) => this.requestItem(p)),
      },
      {
        kind: STREAM_TASK_KINDS.groupOutsider,
        items: outsiders.map((o) => ({
          key: o.participantId,
          refs: { participantId: o.participantId, userId: o.userId },
          since: o.since,
        })),
      },
    ];
    return job.forEach(syncs, async (sync) => {
      const res = await this.call(
        SyncTasksUcDef,
        {
          kind: sync.kind,
          items: sync.items.map((item) => ({ ...item, executorIds })),
        },
        this.caller,
        job.trace,
      );
      if (!res.ok) return res;
      const { opened, closed } = res.value;
      if (opened + closed > 0) {
        this.resolve.app.logger.info(
          this.def.name,
          `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          { kind: sync.kind },
        );
      }
      return ok();
    });
  }

  private requestItem(participant: GroupParticipantAr): Item {
    return {
      key: participant.uuid,
      refs: { participantId: participant.uuid, userId: participant.personId() },
      since: participant.joinRequest()?.requestedAt,
    };
  }
}
