import type { InputOf } from 'dmg-core';
import type { OpenAppTaskUcDef } from 'open-polis/projects';

type OpenAppTask = InputOf<typeof OpenAppTaskUcDef>;

/** Дело, как его держит фейк: вход `openAppTask` и чем кончилось. */
export type FakeAppTask = Omit<OpenAppTask, 'quiet' | 'since'> & {
  taskId: string;
  since: number;
  /** `at` не назван — в миг, с которого ждала. */
  closed?: { outcome: string; at?: number };
};

/** Запись в polis по порядку вызовов. */
export type AppTaskCall = readonly [name: string, input: unknown];
