import { type AppTask, ListTasksUcDef } from '@o-scl/domain/projects/contract';
import {
  SchoolDay,
  type StreamAr,
  StreamTasks,
  type StudentAr,
} from '@o-scl/domain/stream';
import {
  CoreErrors,
  type DomainError,
  ok,
  type Result,
  SystemCaller,
} from 'dmg-core';
import { ServiceUnavailable } from 'dmg-core/app';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import type { CompletableTasksPort } from './completable-tasks.types';

/**
 * Дела «Завершить поток» по идущим потокам — для сверки и реакции. Записи всех
 * потоков — одним чтением, задачи полиса — только где исходы уже есть у всех.
 * Чего-то не прочитали — отказ целиком: неполный список снял бы чужое дело.
 *
 * @see ../stream/job/sync-stream-tasks.job.test.ts
 */
export class CompletableTasks {
  constructor(private readonly port: CompletableTasksPort) {}

  async of(
    streams: readonly StreamAr[],
  ): Promise<Result<readonly AppTask[], DomainError>> {
    if (streams.length === 0) return ok([]);
    const records = await this.records(streams);
    if (!records.ok) return records;
    const { op, deps, trace } = this.port;
    const day = new SchoolDay(deps.schoolZone);
    const app = new SystemCaller(op.ref);
    const at = deps.app.clock();
    const waiting: AppTask[] = [];
    for (const stream of streams) {
      const students = records.value.filter((it) =>
        it.belongsToStream(stream.uuid),
      );
      const { polisId } = new DerivedPolisIds(deps.polis.id, stream.uuid);
      const rule = new StreamTasks(stream, { polisId, day });
      if (rule.settledAt(students) === undefined) continue;
      const input = { polisId };
      const tasks = await deps.facades.call(ListTasksUcDef, input, app, trace);
      if (!tasks.ok) return tasks;
      waiting.push(...rule.completable({ students, tasks: tasks.value }, at));
    }
    return ok(waiting);
  }

  /** Записи потоков; участников отдаёт polis — он может и молчать. */
  private async records(
    streams: readonly StreamAr[],
  ): Promise<Result<readonly StudentAr[], DomainError>> {
    const ids = streams.map(({ uuid }) => uuid);
    try {
      return ok(await this.port.deps.students.findByStreams(ids));
    } catch (error) {
      if (!(error instanceof ServiceUnavailable)) throw error;
      const { service } = error;
      return CoreErrors.SERVICE_UNAVAILABLE.err({ service });
    }
  }
}
