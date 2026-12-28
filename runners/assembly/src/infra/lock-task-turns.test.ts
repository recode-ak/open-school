import { describe, expect, it } from 'bun:test';
import { LockTaskTurns } from './lock-task-turns';

/** Задача, которую держит тест: видно начало и конец. */
const gate = (trail: string[], name: string) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const task = async () => {
    trail.push(`${name}: начал`);
    await promise;
    trail.push(`${name}: кончил`);
    return name;
  };
  return { task, open: resolve };
};

const settle = () => Bun.sleep(0);

describe('LockTaskTurns', () => {
  it('одно имя — задачи по одной, в порядке прихода', async () => {
    const turns = new LockTaskTurns();
    const trail: string[] = [];
    const first = gate(trail, 'первый');
    const second = gate(trail, 'второй');

    const results = Promise.all([
      turns.run('study.lesson', first.task),
      turns.run('study.lesson', second.task),
    ]);
    second.open();
    await settle();
    expect(trail).toEqual(['первый: начал']);

    first.open();
    expect(await results).toEqual(['первый', 'второй']);
    expect(trail).toEqual([
      'первый: начал',
      'первый: кончил',
      'второй: начал',
      'второй: кончил',
    ]);
  });

  it('разные имена друг друга не ждут', async () => {
    const turns = new LockTaskTurns();
    const trail: string[] = [];
    const held = gate(trail, 'задачи');

    const slow = turns.run('tasks', held.task);
    const fast = await turns.run('study.lesson', async () => 'урок');

    expect(fast).toBe('урок');
    expect(trail).toEqual(['задачи: начал']);
    held.open();
    await slow;
  });

  it('исключение в задаче отпускает замок', async () => {
    const turns = new LockTaskTurns();
    const broken = turns.run('tasks', async () => {
      throw new Error('сломалась');
    });

    await expect(broken).rejects.toThrow('сломалась');
    expect(await turns.run('tasks', async () => 'дальше')).toBe('дальше');
  });

  it('tasks снаружи, study.lesson внутри — не зависает', async () => {
    const turns = new LockTaskTurns();

    const inner = await turns.run('tasks', () =>
      turns.run('study.lesson', async () => 'вложенная'),
    );

    expect(inner).toBe('вложенная');
  });
});
