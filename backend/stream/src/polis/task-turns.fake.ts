import { AsyncLocalStorage } from 'node:async_hooks';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { Lock } from 'dmg-core/app';

/**
 * Очереди для тестов операций: задачи одного имени идут по одной, как в
 * приложении, взятые имена записаны. Взять имя изнутри него же — сразу ошибка:
 * в приложении такой вызов повиснет. Замок приложения проверяет сборка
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
    this.taken.push(name);
    const lock = this.locks.get(name) ?? new Lock();
    this.locks.set(name, lock);
    return lock.run(() => this.held.run(new Set(held).add(name), task));
  }
}
