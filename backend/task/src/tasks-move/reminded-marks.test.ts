import { describe, expect, it } from 'bun:test';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { RemindedMarks } from './reminded-marks';
import type { PastTask } from './reminded-marks.types';

const MENTOR = testUuid('person:ментор');
const PAST = testUuid('закрытая');
const OPEN_ID = testUuid('дело в polis');
const DAY = 24 * 60 * 60_000;
const NOW = Date.parse('2026-12-29T06:00:00Z');
const dir = useTempDir('reminded-marks-');
const marks = () => new RemindedMarks(dir().file('task/marks.json'));
const task = (key: string, over: Partial<PastTask> = {}): PastTask => ({
  uuid: testUuid(`old:${key}`),
  createdAt: NOW - 3 * DAY,
  ...{ kind: 'stream.x', key, refs: { streamId: key } },
  executorId: MENTOR,
  status: 'open',
  ...over,
});
const open = (taskId: string, key: string) => ({
  taskId,
  app: { kind: 'stream.x', key },
});

describe('RemindedMarks', () => {
  it('открытой — под id дела в polis, закрытой — под прежним; повтор пуст', async () => {
    const old = [
      task('x', { remindedAt: NOW - DAY }),
      task('x', { uuid: PAST, status: 'closed', remindedAt: NOW - 2 * DAY }),
      task('y'),
    ];
    const seen = [open(OPEN_ID, 'x'), open(testUuid('y'), 'y')];

    await marks().write(await marks().missing(old, seen));

    expect(await marks().remindedAt(OPEN_ID, MENTOR)).toBe(NOW - DAY);
    expect(await marks().remindedAt(PAST, MENTOR)).toBe(NOW - 2 * DAY);
    expect(await marks().missing(old, seen)).toEqual([]);
    const rows = await Bun.file(dir().file('task/marks.json')).json();
    expect(rows).toHaveLength(2);
  });

  it('отметка «сказали» уже есть — напоминание ложится в неё же', async () => {
    const [item] = await marks().missing(
      [task('x', { remindedAt: NOW - DAY })],
      [open(OPEN_ID, 'x')],
    );
    if (item === undefined) throw new Error('отметки нет');
    await marks().write([item]);

    await marks().write([{ ...item, at: NOW }]);

    const rows = await Bun.file(dir().file('task/marks.json')).json();
    expect(rows).toHaveLength(1);
    expect(await marks().remindedAt(OPEN_ID, MENTOR)).toBe(NOW);
  });
});
