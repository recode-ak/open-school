import {
  AppTaskList,
  type AppTaskRow,
  ListAppTasksUcDef,
  SCHOOL_APP,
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
import { BegunActs } from '../../app-tasks/begun-acts';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

/**
 * Сверка уроков: открытые уроки учащихся идущих потоков → `syncAppTasks`. Весь
 * прогон — в очереди уроков: polis закроет всё, чего нет в списке, и урок,
 * открытый между сбором и ответом, пропал бы. Уроки с начатым действием остаются
 * как лежат — записан ли новый, ещё неизвестно. В счёте — перемены, а не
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
    const begun = await BegunActs.read(this.resolve);
    const { logger } = this.resolve.app;
    for (const act of begun.stuck(this.now())) {
      const text = 'Уроки не сверяются: начатое действие не доведено';
      logger.warn(this.def.name, text, act);
    }
    const rows = AppTaskList.of(STUDY_LESSON, await this.rows());
    let changed = 0;
    let refused = 0;
    const { failed } = await job.forEach([rows], async (rows) => {
      const list = await this.keeping(rows, begun, job);
      if (!list.ok) return list;
      const it = list.value;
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
        logger.error(this.def.name, text);
      }
      return ok();
    });
    return { processed: changed, failed: failed + refused };
  }

  /** Уроки с начатым действием — как лежат; не начато ничего — и не читаем. */
  private async keeping(rows: AppTaskList, begun: BegunActs, job: JobRun) {
    if (begun.isEmpty()) return ok(rows);
    const input = { app: SCHOOL_APP, kind: STUDY_LESSON };
    const { caller } = this;
    const open = await this.call(ListAppTasksUcDef, input, caller, job.trace);
    if (!open.ok) return open;
    return ok(
      rows.keeping(open.value, ({ refs }) =>
        begun.holds({ kind: STUDY_LESSON, refs }),
      ),
    );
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
