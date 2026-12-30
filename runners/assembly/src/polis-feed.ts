import {
  PeerReviewModuleDef,
  SyncReviewTasksJobDef,
  TellMissedRoundsJobDef,
} from '@o-scl/domain/peer-review/contract';
import {
  QuestionnaireModuleDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
  SyncStreamTasksJobDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream/contract';
import {
  type AnyJobDef,
  type AnyModuleDef,
  type Identified,
  ok,
} from 'dmg-core';
import {
  type ApiApp,
  type AppContext,
  type Feed,
  FeedReader,
  type JobReport,
  JsonFile,
  Trace,
} from 'dmg-core/app';
import { polisEvents } from 'open-polis/connect';
import { POLIS_FEED_FILE } from './data-layout';

/** Сверки школы с polis — дела и закрытые круги отзывов: какой модуль и какое задание. */
export const TASK_SYNCS: readonly (readonly [AnyModuleDef, AnyJobDef])[] = [
  [StreamModuleDef, SyncOrganizerTasksJobDef],
  [StreamModuleDef, SyncStudentTasksJobDef],
  [StreamModuleDef, SyncStreamTasksJobDef],
  [QuestionnaireModuleDef, SyncQuestionnaireTasksJobDef],
  [PeerReviewModuleDef, SyncReviewTasksJobDef],
  [PeerReviewModuleDef, TellMissedRoundsJobDef],
];

/**
 * События polis для школы: читает шину и отдаёт их реакциям. Пропуск (первый
 * запуск, простой, потеря закладки) чинит сверка всех дел: сверки идут по
 * одной и вне очереди `tasks` — каждая берёт её сама.
 *
 * @see ../tests/open-school-app.polis-feed.test.ts
 */
export class PolisFeed {
  private readonly reader: FeedReader;

  constructor(
    private readonly api: ApiApp<Identified>,
    of: {
      readonly app: string;
      readonly context: AppContext;
      readonly feed: Feed;
      readonly dbDir: string;
    },
  ) {
    this.reader = new FeedReader({
      app: of.app,
      api,
      context: of.context,
      feed: of.feed,
      publishers: [
        {
          ...polisEvents,
          progress: new JsonFile(`${of.dbDir}/${POLIS_FEED_FILE}`),
          resync: () => this.resync(),
        },
      ],
    });
  }

  /** Один раз и после подписки уведомлений: иначе событие уйдёт мимо людей. */
  start(): void {
    this.reader.start();
  }

  stop(): Promise<void> {
    return this.reader.stop();
  }

  /** Дочитать до конца без пауз — для тестов. */
  catchUp(): Promise<void> {
    return this.reader.catchUp();
  }

  private async resync() {
    let processed = 0;
    let failed = 0;
    for (const [module, job] of TASK_SYNCS) {
      const res = await this.api.runJob(module, job, Trace.forJob(job));
      // Одна не прошла — остальные всё равно нужны; читатель повторит все
      if (res.ok) {
        processed += res.value.processed;
        failed += res.value.failed;
      } else failed += 1;
    }
    const report: JobReport = { processed, failed };
    return ok(report);
  }
}
