import type { DomainError, Result } from 'dmg-core';
import type {
  AppTaskClosing,
  AppTaskSync,
  AppTaskSynced,
  HeldAppTask,
} from './app-task-list.types';

type Log = (name: string, text: string, meta?: Record<string, unknown>) => void;

/** Чем сверяет задание: его вызовы polis, его журнал и имя в нём. */
export type AppTaskSyncerPort = {
  /** Открытые дела школы этого вида. */
  list(kind: string): Promise<Result<readonly HeldAppTask[], DomainError>>;
  close(task: AppTaskClosing): Promise<Result<unknown, DomainError>>;
  sync(input: AppTaskSync): Promise<Result<AppTaskSynced, DomainError>>;
  readonly logger: { readonly info: Log; readonly warn: Log };
  readonly name: string;
};

export type AppTaskSyncOptions = {
  /** Людям не сообщать. */
  readonly quiet?: boolean;
  /** Истёкшие пока не закрывать: рано по часам. */
  readonly holdExpired?: boolean;
};
