import type { HalfFiles, PastPlan, PastStreamAbout } from '@o-scl/be-stream';
import type { Timestamp } from 'dmg-core';
import type { ScriptApp } from '../_app';
import type { ScriptIo } from '../script-io.types';

/** Чем скрипты переноса пользуются кроме данных; тест подменяет. */
export type PolisPastPorts = {
  readonly io: ScriptIo;
  /** Приложение школы над каталогом и polis по адресу; нет адреса — без polis. */
  readonly open: (dbDir: string, url: string | undefined) => Promise<ScriptApp>;
  readonly wait: (ms: number) => Promise<void>;
  readonly now: () => Timestamp;
};

/** О чём спрашивают `LivePast`. */
export type LivePastInput = {
  readonly dbDir: string;
  readonly schoolPolisId: string;
  readonly polisUrl?: string;
  readonly leftFile?: string;
  /** Потоки не из каталога, а из этих файлов. */
  readonly files?: HalfFiles;
};

/** Разобранные аргументы запуска. */
export type PolisPastArgs = {
  readonly mode: 'report' | 'numbers';
  readonly write: boolean;
  /** Потоки, которые писать. */
  readonly streamIds: readonly string[];
  readonly polisUrl?: string;
  readonly schoolPolisId?: string;
  readonly leftFile?: string;
};

/** Поток в отчёте. */
export type PastRow = {
  readonly about: PastStreamAbout;
  /** Имя в polis. */
  readonly name: string;
  readonly plan: PastPlan;
};

/** Полис школы, куда лягут потоки. */
export type PastSchool = {
  readonly name: string;
  readonly voices: ReadonlySet<string>;
};
