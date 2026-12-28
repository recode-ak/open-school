import type { ScriptApp } from './_app';
import type { ScriptIo } from './script-io.types';

/** Разобранный вызов. */
export type SyncArgs = {
  /** Не назван — выбор из списка. */
  readonly streamId: string | undefined;
  readonly polisUrl: string;
  readonly schoolPolisId: string;
  readonly dryRun: boolean;
};

/** Ввод-вывод и приложение: в тестах подменяются. */
export type SyncPorts = {
  readonly io: ScriptIo;
  readonly open: (
    dbDir: string,
    url: string,
    schoolPolisId: string,
  ) => Promise<ScriptApp>;
};
