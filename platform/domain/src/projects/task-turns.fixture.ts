import type { TaskTurns } from './task-turns.types';

/**
 * Очереди для тестов операций: взятые имена записаны. Взять имя, которое ещё
 * занято, — сразу ошибка: изнутри него же вызов в приложении повиснет. Замок
 * приложения проверяет сборка (`lock-task-turns.test.ts`).
 */
export class TaskTurnsFake implements TaskTurns {
  readonly taken: string[] = [];

  private readonly held = new Set<string>();

  async run<T>(name: string, task: () => Promise<T>): Promise<T> {
    if (this.held.has(name)) {
      throw new Error(`Очередь «${name}» взята изнутри неё же`);
    }
    this.taken.push(name);
    this.held.add(name);
    try {
      return await task();
    } finally {
      this.held.delete(name);
    }
  }
}
