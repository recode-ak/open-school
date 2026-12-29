import { describe, expect, it } from 'bun:test';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { RemindedMarks } from './reminded-marks';
import { DAY, item, MENTOR, NOW, oldTask, seenAs } from './tasks-move.test-kit';

const PAST = testUuid('закрытая');
const KIND = STREAM_TASK_KINDS.studentIdle;
const dir = useTempDir('reminded-marks-');
const marks = () => new RemindedMarks(dir().file('task/marks.json'));

describe('RemindedMarks', () => {
  it('открытой — под id дела в polis, закрытой — под прежним; повтор пуст', async () => {
    const open = oldTask(KIND, 'x', { remindedAt: NOW - DAY });
    const past = oldTask(KIND, 'x', {
      ...{ uuid: PAST, status: 'closed', remindedAt: NOW - 2 * DAY },
    });
    const quiet = oldTask(KIND, 'y');
    const seen = [seenAs(KIND, item('x')), seenAs(KIND, item('y'))];
    const old = [open, past, quiet];
    const taskId = seen[0]?.taskId ?? '';

    await marks().write(await marks().missing(old, seen));

    expect(await marks().remindedAt(taskId, MENTOR)).toBe(NOW - DAY);
    expect(await marks().remindedAt(PAST, MENTOR)).toBe(NOW - 2 * DAY);
    expect(await marks().missing(old, seen)).toEqual([]);
    const rows = await Bun.file(dir().file('task/marks.json')).json();
    expect(rows).toHaveLength(2);
  });
});
