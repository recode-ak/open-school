import {
  AppTaskList,
  AppTaskSyncer,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireCompleteTask,
  type QuestionnaireModuleDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { QuestionnaireDeps } from '../../questionnaire.module';

/**
 * Сверка дел анкет с polis. Очередь `tasks` взята до чтения анкет и до ответа:
 * иначе команда закончит анкету между ними, а список вернёт её дело. Тихо:
 * анкету человек начал сам, «Новая задача» ему не нужна.
 *
 * @see ./sync-questionnaire-tasks.job.test.ts
 */
export class SyncQuestionnaireTasksJob extends JobFromDef<
  typeof SyncQuestionnaireTasksJobDef,
  QuestionnaireDeps
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(SyncQuestionnaireTasksJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    return this.resolve.taskTurns.run('tasks', async () => {
      const started = await this.resolve.questionnaires.findInProgress([
        'standard',
      ]);
      const rule = new QuestionnaireCompleteTask(this.resolve.schoolPolisId);
      const list = AppTaskList.ofKind(
        QUESTIONNAIRE_TASK_KINDS.complete,
        started.flatMap((questionnaire) => rule.waiting(questionnaire)),
      );
      const syncer = this.syncer(job.trace);
      const quiet = { quiet: true };
      return job.forEach([list], (it) => syncer.run(it, this.now(), quiet));
    });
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
