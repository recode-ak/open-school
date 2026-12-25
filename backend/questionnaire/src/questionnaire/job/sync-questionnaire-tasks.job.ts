import {
  QUESTIONNAIRE_TASK_KINDS,
  type QuestionnaireAr,
  QuestionnaireCompleteTask,
  type QuestionnaireModuleDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { QuestionnaireDeps } from '../../questionnaire.module';

/**
 * Сверка задач «Завершить анкету»: обычные анкеты в работе — репозиторий,
 * конверт задачи — `QuestionnaireCompleteTask` (то же, что у реакции на
 * `started`), момент задачи — начало анкеты; решение, что открыть и закрыть, —
 * у модуля задач (`syncTasks`). Один вызов на вид — шаг `forEach`: отказ
 * пишется в лог и отчёт. Пустой список тоже сверяется — так закрываются задачи
 * анкет, ушедших без события.
 *
 * @see questionnaire/job/sync-questionnaire-tasks.job.test.ts
 */
export class SyncQuestionnaireTasksJob extends JobFromDef<
  typeof SyncQuestionnaireTasksJobDef,
  QuestionnaireDeps
> {
  constructor(deps: QuestionnaireDeps, module: typeof QuestionnaireModuleDef) {
    super(SyncQuestionnaireTasksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const started = await this.resolve.questionnaires.findInProgress([
      'standard',
    ]);
    const kind = QUESTIONNAIRE_TASK_KINDS.complete;
    return job.forEach([kind], async () => {
      const res = await this.call(
        SyncTasksUcDef,
        { kind, items: started.map((q) => this.item(q)) },
        this.caller,
        job.trace,
      );
      if (!res.ok) return res;
      const { opened, closed } = res.value;
      if (opened + closed > 0) {
        this.resolve.app.logger.info(
          this.def.name,
          `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          { kind },
        );
      }
      return ok();
    });
  }

  private item(questionnaire: QuestionnaireAr) {
    return {
      ...QuestionnaireCompleteTask.of(questionnaire.ref()),
      since: questionnaire.view().createdAt,
    };
  }
}
