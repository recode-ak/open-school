import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { AppTaskDiff } from './app-task-diff';
import type { AppTask } from './app-task-list.types';

const task = (key: string, over: Partial<AppTask> = {}): AppTask => ({
  kind: 'stream.outcomeDue',
  key,
  text: 'Поставить итог студенту',
  refs: { studentId: testUuid(2) },
  personIds: [testUuid(1)],
  polisId: testUuid(3),
  since: 1,
  ...over,
});
const closed = (key: string, kind = 'stream.outcomeDue') => ({
  kind,
  key,
  outcome: 'done' as const,
});

describe('AppTaskDiff', () => {
  it('ждать перестали — закрыть, стали ждать — открыть, прежнее не трогать', () => {
    const diff = new AppTaskDiff(
      [task('а'), task('б')],
      [task('б'), task('в')],
    );

    expect(diff.closing('done')).toEqual([closed('а')]);
    expect(diff.opening()).toEqual([task('в')]);
  });

  it('ничего не изменилось — polis звать незачем', () => {
    const diff = new AppTaskDiff([task('а')], [task('а')]);

    expect(diff.closing('done')).toEqual([]);
    expect(diff.opening()).toEqual([]);
  });

  it('один ключ у разных видов — разные дела', () => {
    const other = task('а', { kind: 'stream.studentIdle' });

    const diff = new AppTaskDiff([task('а'), other], [task('а')]);

    expect(diff.closing('done')).toEqual([closed('а', 'stream.studentIdle')]);
  });

  it('ждут заново, с другого мига — прежнее закрыть и открыть новое', () => {
    const again = task('а', { since: 2 });

    const diff = new AppTaskDiff([task('а')], [again]);

    expect(diff.closing('done')).toEqual([closed('а')]);
    expect(diff.opening()).toEqual([again]);
  });
});
