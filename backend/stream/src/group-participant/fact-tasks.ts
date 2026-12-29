import type { AppTaskDiff } from '@o-scl/domain/projects/contract';
import { CoreErrors, type DomainError, type Result } from 'dmg-core';
import type { FactTasksPort } from './fact-tasks.types';

/**
 * Дела вслед за случившимся в Telegram: заявку подали, в группу вошли или вышли.
 * Отказать уже нельзя, а сигнал не повторится, поэтому отказ polis факта не
 * держит — строка в журнале, дело откроет или закроет часовая сверка. Молчит —
 * дальше не спрашиваем: каждый вызов ждал бы своего срока.
 *
 * @see ./fact-tasks.test.ts
 */
export class FactTasks {
  constructor(private readonly port: FactTasksPort) {}

  async follow(diff: AppTaskDiff): Promise<void> {
    const { port } = this;
    const steps = [
      ...diff.closing('cancelled').map((task) => ({
        task,
        run: () => port.close(task),
      })),
      ...diff.opening().map((task) => ({ task, run: () => port.open(task) })),
    ];
    for (const { task, run } of steps) {
      if (this.isSilent(await run(), task)) return;
    }
  }

  private isSilent(
    res: Result<unknown, DomainError>,
    { kind, key }: { readonly kind: string; readonly key: string },
  ): boolean {
    if (res.ok) return false;
    const { logger, name } = this.port;
    const { code } = res.error;
    const isSilent = code === CoreErrors.SERVICE_UNAVAILABLE.code;
    const text = 'Факт записан, а дело в polis — нет: исправит сверка';
    logger[isSilent ? 'warn' : 'error'](name, text, { kind, key, code });
    return isSilent;
  }
}
