import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import type { AppTaskCloserPort } from './app-task-closer.types';
import type { AppTaskClosing } from './app-task-list.types';

/**
 * Закрывает в polis дела, которых после команды человека больше не ждут, — до
 * записи школы. polis молчит — отказ человеку: повтор пройдёт. Прочий отказ
 * повтором не лечится и человеку не мешает: строка в журнале, школа записывает
 * своё, а лишнее дело снимает часовая сверка вида.
 *
 * @see ./app-task-closer.test.ts
 */
export class AppTaskCloser<E extends DomainError> {
  constructor(private readonly port: AppTaskCloserPort<E>) {}

  async close(tasks: readonly AppTaskClosing[]): Promise<Result<void, E>> {
    const { logger, name } = this.port;
    for (const task of tasks) {
      const closed = await this.port.close(task);
      if (closed.ok) continue;
      const { code } = closed.error;
      if (code === CoreErrors.SERVICE_UNAVAILABLE.code) return closed;
      const text = 'polis не закрыл дело — лишнее снимет сверка';
      logger.error(name, text, { ...task, code });
    }
    return ok();
  }
}
