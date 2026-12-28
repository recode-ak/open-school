import type { InputOf, OutputOf } from 'dmg-core';
import type { SyncAppTasksUcDef } from 'open-polis/projects';

/** Вход `syncAppTasks`. */
export type AppTaskSync = InputOf<typeof SyncAppTasksUcDef>;

/** Одна задача в списке сверки, как её ждёт polis. */
export type AppTaskRow = AppTaskSync['items'][number];

export type AppTaskSynced = OutputOf<typeof SyncAppTasksUcDef>;
