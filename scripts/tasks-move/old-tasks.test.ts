import { describe, expect, it } from 'bun:test';
import { useTempDir } from 'dmg-core/testing';
import { OldTasksFile } from './old-tasks';
import { oldTask } from './tasks-move.test-kit';

const dir = useTempDir('old-tasks-');
const path = () => dir().file('task/tasks.json');
const file = () => new OldTasksFile(path());

describe('OldTasksFile', () => {
  it('файла нет — задач не было; незнакомые поля живут', async () => {
    expect(await file().rows()).toEqual([]);
    const row = { ...oldTask('stream.x', 'a'), outcome: 'done' };

    await file().write([row]);

    expect(await file().rows()).toEqual([row]);
  });

  it('сумма меняется с любым полем, а от прочтения — нет', async () => {
    await file().write([oldTask('stream.x', 'a')]);
    const before = await file().sum();

    expect(await file().sum()).toBe(before);
    await file().write([oldTask('stream.x', 'a', { remindedAt: 1 })]);
    expect(await file().sum()).not.toBe(before);
  });

  it('запись не того вида — отказ', async () => {
    await Bun.write(path(), JSON.stringify([{ uuid: 'a' }]));

    await expect(file().rows()).rejects.toThrow();
  });
});
