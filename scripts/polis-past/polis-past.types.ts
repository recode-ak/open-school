import type { PastPlan, PastStreamAbout } from '@o-scl/be-stream';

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
