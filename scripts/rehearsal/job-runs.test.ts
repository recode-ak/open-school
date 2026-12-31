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

const ran = (lastRuns: Record<string, number>) =>
  Bun.write(
    dir().file('jobs/last-runs.json'),
    JSON.stringify({ version: 1, lastRuns }),
  );
const OPS = ['syncReviewTasks', 'syncCourseRounds'];

describe('JobRuns', () => {
  it('ничего не шло — нет ни одного', () => {
    const runs = new JobRuns(dir().path);
    expect(runs.trouble(OPS, 100)).toEqual({ missing: OPS, failing: [] });
    expect(runs.lastOf(OPS)).toBe(0);
  });

  it('шло ли с названного мига — по расписанию: пустой прогон журнал не пишет', async () => {
    const runs = new JobRuns(dir().path);
    await ran({ syncReviewTasks: 100, syncCourseRounds: 99, прочее: 500 });
    const { missing, failing } = runs.trouble(OPS, 100);
    expect({ missing, failing }).toEqual({
      ...{ missing: ['syncCourseRounds'], failing: [] },
    });
    expect(runs.lastOf(OPS)).toBe(100);
  });

  it('отказ сверки кругов виден; прежнее, чужое и операции — не в счёт', async () => {
    write(line('syncReviewTasks', failed));
    const runs = new JobRuns(dir().path);
    await ran({ syncReviewTasks: 100, syncCourseRounds: 100 });
    write(
      line('syncReviewTasks', failed, 'useCase'),
      line('checkStudentGroup', failed),
      line('syncCourseRounds', failed),
    );
    expect(runs.trouble(OPS, 100)).toEqual({
      ...{ missing: [], failing: ['syncCourseRounds'] },
    });
  });

  it('судят по последнему прогону: отказ, который прошёл, не в счёт', async () => {
    const runs = new JobRuns(dir().path);
    await ran({ syncReviewTasks: 100, syncCourseRounds: 100 });
    write(
      line('syncReviewTasks', failed),
      line('syncCourseRounds', clean),
      line('syncReviewTasks', clean),
      line('syncCourseRounds', { ok: false, error: { code: 'SERVER' } }),
    );
    expect(runs.trouble(OPS, 100).failing).toEqual(['syncCourseRounds']);
  });

  it('сколько людей обработало задание', () => {
    const runs = new JobRuns(dir().path);
    write(line('remindTasks', clean), line('remindTasks', clean));
    expect(runs.processed('remindTasks')).toBe(4);
    expect(runs.processed('syncReviewTasks')).toBe(0);
  });
});
