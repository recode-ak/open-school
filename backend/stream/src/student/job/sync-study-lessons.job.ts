import {
  AppTaskList,
  type AppTaskRow,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  STUDY_LESSON,
  type StreamModuleDef,
  StudyGoalsDcs,
  SyncStudyLessonsJobDef,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

/**
 * Сверка уроков: открытые уроки учащихся идущих потоков → `syncAppTasks`. Весь
 * прогон — в очереди уроков: polis закроет всё, чего нет в списке, и урок,
 * открытый между сбором и ответом, пропал бы. Начатое действие прогон
 * пропускает — записан ли его урок, ещё неизвестно. В счёте — перемены, а не
 * строки: всё сошлось — прогон пустой.
 *
 * @see ./sync-study-lessons.job.test.ts
 */
export class SyncStudyLessonsJob extends JobFromDef<
  typeof SyncStudyLessonsJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudyLessonsJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    return this.resolve.taskTurns.run(STUDY_LESSON, () => this.sync(job));
  }

  private async sync(job: JobRun): Promise<JobReport> {
    if (await this.hasBegun()) return { processed: 0, failed: 0 };
    const list = AppTaskList.of(STUDY_LESSON, await this.rows());
    let changed = 0;
    let refused = 0;
    const { failed } = await job.forEach([list], async (it) => {
      const synced = await this.call(
        SyncAppTasksUcDef,
        it.input({ quiet: true }),
        this.caller,
        job.trace,
      );
      if (!synced.ok) return synced;
      changed = synced.value.opened + synced.value.closed;
      const refusals = it.refusals(synced.value);
      refused = refusals.length;
      for (const text of refusals) {
        this.resolve.app.logger.error(this.def.name, text);
      }
      return ok();
    });
    return { processed: changed, failed: failed + refused };
  }

  private async hasBegun(): Promise<boolean> {
    const { streams, students } = this.resolve;
    const marks = [...(await streams.marks()), ...(await students.marks())];
    return marks.some(({ begun }) => begun !== undefined);
  }

  private async rows(): Promise<readonly AppTaskRow[]> {
    const { streams, students, polis } = this.resolve;
    const studying = await students.findStudying();
    const streamIds = studying.map((it) => it.view().streamId);
    const found = await streams.findByIds([...new Set(streamIds)]);
    return found
      .filter((stream) => stream.isRunning())
      .flatMap((stream) => {
        const ids = new DerivedPolisIds(polis.id, stream.uuid);
        const goals = new StudyGoalsDcs({ stream, ids });
        return studying
          .filter((it) => it.belongsToStream(stream.uuid))
          .flatMap((it) => goals.lessonRow(it) ?? []);
      });
  }
}
