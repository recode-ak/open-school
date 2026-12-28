import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { Lock } from 'dmg-core/app';

/**
 * Очереди по именам в памяти процесса: свой `Lock` на каждое. Экземпляр — один
 * на приложение, иначе операции и сверка разойдутся по разным очередям.
 *
 * @see ./lock-task-turns.test.ts
 */
export class LockTaskTurns implements TaskTurns {
  private readonly locks = new Map<string, Lock>();

  run<T>(name: string, task: () => Promise<T>): Promise<T> {
    let lock = this.locks.get(name);
    if (lock === undefined) {
      lock = new Lock();
      this.locks.set(name, lock);
    }
    return lock.run(task);
  }
}
