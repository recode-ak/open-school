import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import type { AppTaskList } from './app-task-list';
import type {
  AppTaskSyncerPort,
  AppTaskSyncOptions,
} from './app-task-syncer.types';

/**
 * Сверка одного вида дел с polis — одна на все задания школы: снять устаревшие,
 * отдать полный список, записать в журнал, что изменилось и чего polis не взял.
 * Очередь `tasks` берёт задание — до того, как собрал список: иначе команда
 * решит дело между ними, а список вернёт его.
 *
 * @see ./app-task-syncer.test.ts
 */
export class AppTaskSyncer {
  constructor(private readonly port: AppTaskSyncerPort) {}

  async run(
    waiting: AppTaskList,
    at: Timestamp,
    {
      quiet = false,
      holdExpired = false,
      keeps = () => false,
      keepSince = false,
    }: AppTaskSyncOptions = {},
  ): Promise<Result<void, DomainError>> {
    const { port } = this;
    const { kind } = waiting;
    const open = await port.list(kind);
    if (!open.ok) return open;
    const known = waiting.keeping(open.value, keeps);
    const list = holdExpired ? known.holding(open.value, at) : known;
    for (const task of list.outdated(open.value, at, { keepSince })) {
      const res = await port.close(task);
      if (!res.ok) return res;
    }
    const res = await port.sync(list.input({ quiet }));
    if (!res.ok) return res;
    for (const line of list.refusals(res.value)) {
      port.logger.warn(port.name, line);
    }
    const { opened, closed } = res.value;
    if (opened + closed > 0) {
      const text = `Сверка задач: открыто ${opened}, закрыто ${closed}`;
      port.logger.info(port.name, text, { kind });
    }
    return ok();
  }
}
