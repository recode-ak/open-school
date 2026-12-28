import type { DomainError, Result } from 'dmg-core';
import type { AppTaskClosing } from './app-task-list.types';

/** Чем закрывает операция: её вызов polis, её журнал и имя в нём. */
export type AppTaskCloserPort<E extends DomainError> = {
  close(task: AppTaskClosing): Promise<Result<unknown, E>>;
  readonly logger: {
    error(name: string, text: string, meta: Record<string, unknown>): void;
  };
  readonly name: string;
};
