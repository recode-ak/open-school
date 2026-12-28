import type { ScriptApp } from '../_app';
import type { PolisPastPorts } from '../polis-past/polis-past.types';

/** Разобранный вызов. */
export type SwitchArgs = {
  readonly mode: 'forward' | 'back' | 'windows';
  readonly write: boolean;
  /** Переход после отката: отложенные половины уже лежат рядом. */
  readonly again: boolean;
  readonly polisUrl: string;
  readonly schoolPolisId: string;
};

export type SwitchPorts = Omit<PolisPastPorts, 'open'> & {
  /** `schoolPolisId` — полис школы, если потоки читает само приложение. */
  readonly open: (
    dbDir: string,
    url: string | undefined,
    schoolPolisId?: string,
  ) => Promise<ScriptApp>;
};

/**
 * Где каталог: `old` — потоки в прежних файлах, `new` — в половинах; остальное —
 * оборванная запись: переход положил один файл, откат отложил одну половину.
 */
export type SwitchStage =
  | { readonly kind: 'old' | 'new' | 'forward_unfinished' }
  | { readonly kind: 'back_unfinished'; readonly stamp: string };

/** Содержимое двух файлов: потоки и студенты; файла нет — `undefined`. */
export type FilePair = readonly [string | undefined, string | undefined];

/** По чему видно, в каком из файлов запись писали позже. */
export type HalfRow = {
  readonly uuid: string;
  readonly updatedAt: number;
  readonly version?: number;
};

/** Собранное и проверенное; пока есть `problems`, писать нельзя. */
export type SwitchDraft = {
  readonly lines: readonly string[];
  readonly problems: readonly string[];
  /** Из чего собрано и что будет записано: второй сбор обязан дать то же. */
  readonly from: readonly FilePair[];
  readonly files?: readonly [string, string];
  /** Собранное уже лежит: писать нечего. */
  readonly isDone?: true;
};

/** Переход или откат: сбор ничего не меняет, запись — только собранного. */
export interface SwitchMove {
  readonly question: string;
  readonly done: string;
  collect(): Promise<SwitchDraft>;
  write(files: readonly [string, string]): Promise<void>;
  /** Что не так с записанным. */
  verify(files: readonly [string, string]): Promise<readonly string[]>;
}
