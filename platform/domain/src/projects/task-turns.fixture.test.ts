import { describe, expect, it } from 'bun:test';
import { TaskTurnsFake } from './task-turns.fixture';

describe('TaskTurnsFake', () => {
  it('задачи одного имени — по одной, разных — вместе', async () => {
    const turns = new TaskTurnsFake();
    const gate = Promise.withResolvers<void>();
    const done: string[] = [];
    const first = turns.run('tasks', () => gate.promise);
    const second = turns.run('tasks', async () => done.push('второй'));

    await turns.run('study.lesson', async () => done.push('чужой'));
    expect(done).toEqual(['чужой']);

    gate.resolve();
    await Promise.all([first, second]);
    expect(done).toEqual(['чужой', 'второй']);
    expect(turns.taken).toEqual(['tasks', 'tasks', 'study.lesson']);
  });

  it('имя изнутри него же — ошибка, а не зависание', async () => {
    const turns = new TaskTurnsFake();
    const inner = () => turns.run('tasks', async () => {});

    await expect(
      turns.run('tasks', () => turns.run('study.lesson', inner)),
    ).rejects.toThrow('взята изнутри');
  });

  it('`tasks` изнутри другой очереди — ошибка, наоборот — можно', async () => {
    const turns = new TaskTurnsFake();
    const inner = (name: string) => () => turns.run(name, async () => name);

    await expect(turns.run('study.lesson', inner('tasks'))).rejects.toThrow(
      'внешняя',
    );
    expect(await turns.run('tasks', inner('study.lesson'))).toBe(
      'study.lesson',
    );
  });
});
