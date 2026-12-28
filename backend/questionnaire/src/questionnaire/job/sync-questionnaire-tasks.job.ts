import {
  AppTaskList,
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
import { ok } from 'dmg-core';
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
      return job.forEach([list], (it) => this.sync(it, job.trace));
    });
  }

  private async sync(list: AppTaskList, trace: Trace) {
    const { kind } = list;
    const mine = { app: SCHOOL_APP, kind };
    const open = await this.call(ListAppTasksUcDef, mine, this.caller, trace);
    if (!open.ok) return open;
    for (const task of list.outdated(open.value, this.now())) {
      const res = await this.call(CloseAppTaskUcDef, task, this.caller, trace);
      if (!res.ok) return res;
    }
    const input = list.input({ quiet: true });
    const res = await this.call(SyncAppTasksUcDef, input, this.caller, trace);
    if (!res.ok) return res;
    const { logger } = this.resolve.app;
    for (const line of list.refusals(res.value)) {
      logger.warn(this.def.name, line);
    }
    const { opened, closed } = res.value;
    if (opened + closed > 0) {
      const text = `Сверка задач: открыто ${opened}, закрыто ${closed}`;
      logger.info(this.def.name, text, { kind });
    }
    return ok();
  }
}
