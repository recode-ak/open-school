import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';

/** Чем команда ведёт в polis дела людей: закрыть лишние, открыть новые. */
export const APP_TASK_CALLS = [CloseAppTaskUcDef, OpenAppTaskUcDef] as const;

/** Чем сверка приводит дела в polis к тому, что ждёт в школе. */
export const APP_TASK_SYNC_CALLS = [
  ListAppTasksUcDef,
  CloseAppTaskUcDef,
  SyncAppTasksUcDef,
] as const;
