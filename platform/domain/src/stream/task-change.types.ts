import type { AppTask, AppTaskClosing } from '@o-scl/domain/projects/contract';

/** Вход `openAppTask`; `quiet` — людям о нём не сообщать. */
export type OpeningTask = AppTask & { readonly quiet?: true };

/** Что перемена меняет в делах polis; пусто — polis звать незачем. */
export type TaskChange = {
  readonly closing: readonly AppTaskClosing[];
  readonly opening: readonly OpeningTask[];
};
