import { AsyncLocalStorage } from 'node:async_hooks';
import { Lock } from 'dmg-core/app';
import type { TaskTurns } from './task-turns.types';

/**
 * Очереди для тестов операций: задачи одного имени идут по одной, как в
 * приложении, взятые имена записаны. Взять имя изнутри него же или `tasks` изнутри
 * другой очереди — сразу ошибка: в приложении первый вызов повиснет, а второй —
 * стоит ему встретиться с идущим в обратном порядке. Замок приложения проверяет сборка
 * (`lock-task-turns.test.ts`).
 */
export class TaskTurnsFake implements TaskTurns {
  readonly taken: string[] = [];

  private readonly locks = new Map<string, Lock>();
  private readonly held = new AsyncLocalStorage<ReadonlySet<string>>();

  run<T>(name: string, task: () => Promise<T>): Promise<T> {
    const held = this.held.getStore();
    if (held?.has(name)) {
      return Promise.reject(
        new Error(`Очередь «${name}» взята изнутри неё же`),
      );
    }
    if (name === 'tasks' && held?.size) {
      const outer = [...held].join('», «');
      return Promise.reject(
        new Error(`Очередь «tasks» — внешняя, а взята изнутри «${outer}»`),
      );
    }
    this.taken.push(name);
    const lock = this.locks.get(name) ?? new Lock();
    this.locks.set(name, lock);
    return lock.run(() => this.held.run(new Set(held).add(name), task));
  }
}
