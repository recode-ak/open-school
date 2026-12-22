import { describe, expect, test } from 'bun:test';
import {
  NoticeStreamStartsJobDef,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { ok, Trace } from 'dmg-core';
import type { JobRunApi } from 'dmg-core/app';
import { SequentialJobRuns } from './sequential-job-runs';

describe('SequentialJobRuns', () => {
  /** Приложение, чей прогон `failing` бросает; журнал — начала и концы прогонов. */
  const recorded = (failing?: string) => {
    const journal: string[] = [];
    const runJob: JobRunApi['runJob'] = async (_module, job) => {
      journal.push(`${job.name}: начат`);
      await Bun.sleep(1);
      if (job.name === failing) throw new Error('сбой прогона');
      journal.push(`${job.name}: кончен`);
      return ok({ processed: 0, failed: 0 });
    };
    return { journal, runs: new SequentialJobRuns({ runJob }) };
  };

  const both = (runs: SequentialJobRuns) =>
    Promise.allSettled(
      [NoticeStreamStartsJobDef, SyncStreamTasksJobDef].map((job) =>
        runs.runJob(StreamModuleDef, job, Trace.forJob(job)),
      ),
    );

  test('запущенные разом прогоны идут по одному, в порядке запуска', async () => {
    const { journal, runs } = recorded();

    await both(runs);

    expect(journal).toEqual([
      'noticeStreamStarts: начат',
      'noticeStreamStarts: кончен',
      'syncStreamTasks: начат',
      'syncStreamTasks: кончен',
    ]);
  });

  test('исключение прогона уходит его вызывающему, следующий идёт', async () => {
    const { journal, runs } = recorded('noticeStreamStarts');

    const [failed, next] = await both(runs);

    expect(failed?.status).toBe('rejected');
    expect(next?.status).toBe('fulfilled');
    expect(journal).toContain('syncStreamTasks: кончен');
  });
});
