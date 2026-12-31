import { describe, expect, it } from 'bun:test';
import { appendFileSync, mkdirSync } from 'node:fs';
import { useTempDir } from 'dmg-core/testing';
import { JobRuns } from './job-runs';

const dir = useTempDir('rehearsal-jobs-');

const line = (op: string, result: object, kind = 'job') =>
  `${JSON.stringify({ kind, op, result })}\n`;
const clean = { ok: true, output: { processed: 2, failed: 0 } };
const failed = { ok: true, output: { processed: 2, failed: 1 } };

const write = (...lines: string[]) => {
  mkdirSync(dir().file('oplog'), { recursive: true });
  appendFileSync(dir().file('oplog/2026-12-31.jsonl'), lines.join(''));
};

describe('JobRuns', () => {
  it('журнала нет — сверок не было', () => {
    expect(new JobRuns(dir().path).syncs()).toEqual({ runs: 0, failing: [] });
  });

  it('записанное до запуска, прочие задания и операции не считаются', () => {
    write(line('syncReviewTasks', failed));
    const runs = new JobRuns(dir().path);
    write(
      line('syncReviewTasks', clean),
      line('syncCourseRounds', failed),
      line('syncReviewTasks', failed, 'useCase'),
    );
    expect(runs.syncs()).toEqual({ runs: 1, failing: [] });
  });

  it('судят по последнему прогону: отказ, который прошёл, не в счёт', () => {
    const runs = new JobRuns(dir().path);
    write(
      line('syncReviewTasks', failed),
      line('syncStreamTasks', clean),
      line('syncReviewTasks', clean),
      line('syncStreamTasks', { ok: false, error: { code: 'SERVER' } }),
    );
    expect(runs.syncs()).toEqual({ runs: 4, failing: ['syncStreamTasks'] });
  });

  it('сколько людей обработало задание', () => {
    const runs = new JobRuns(dir().path);
    write(line('remindTasks', clean), line('remindTasks', clean));
    expect(runs.processed('remindTasks')).toBe(4);
    expect(runs.processed('syncReviewTasks')).toBe(0);
  });

  it('прогон с названного мига — по записи расписания', async () => {
    const runs = new JobRuns(dir().path);
    expect(runs.isRunSince('remindTasks', 100)).toBe(false);
    await Bun.write(
      dir().file('jobs/last-runs.json'),
      JSON.stringify({ version: 1, lastRuns: { remindTasks: 100 } }),
    );
    expect(runs.isRunSince('remindTasks', 100)).toBe(true);
    expect(runs.isRunSince('remindTasks', 101)).toBe(false);
  });
});
