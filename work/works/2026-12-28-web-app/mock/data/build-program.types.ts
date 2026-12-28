/** Поля `data/courses/*.json`, нужные выдержке. Прочие (автор и др.) не берём. */

export type RawModule = {
  readonly uuid: string;
  readonly title: string;
  readonly description: string;
  readonly goal: string;
  readonly result: string;
  readonly projects: readonly RawProject[];
};

export type RawProject = {
  readonly title: string;
  readonly goal: string;
  readonly result: string;
  readonly lessonIds: readonly string[];
};

export type RawLesson = {
  readonly uuid: string;
  readonly title: string;
  readonly estimatedMinutes: number;
  readonly stepIds: readonly string[];
};

/** `description` у шага — его название. */
export type RawStep = {
  readonly uuid: string;
  readonly description: string;
  readonly content: string;
  readonly kind: 'text' | 'code';
};

/** Модуль выдержки: имя константы, она же приставка ключей. */
export type ModulePick = {
  readonly key: 'syntax' | 'core';
  readonly title: string;
  /** Уроки, которые открывают в сценариях: проект (с 1) и название. */
  readonly opened: readonly {
    readonly project: number;
    readonly lesson: string;
  }[];
};
