import type { InputOf, OutputOf } from 'dmg-core';
import type { CloseAppTaskUcDef, SyncAppTasksUcDef } from 'open-polis/projects';

/** Вход `syncAppTasks`. */
export type AppTaskSync = InputOf<typeof SyncAppTasksUcDef>;

/** Одна задача в списке сверки, как её ждёт polis. */
export type AppTaskRow = AppTaskSync['items'][number];

/** Та же задача со своим видом: вход `openAppTask`, строка правила «что ждёт». */
export type AppTask = AppTaskRow & { readonly kind: string };

/** Вход `closeAppTask`. */
export type AppTaskClosing = InputOf<typeof CloseAppTaskUcDef>;

/** Открытая задача из ответа polis — что в ней читает сверка. */
export type OpenedAppTask = {
  readonly app?:
    | {
        readonly kind: string;
        readonly key: string;
        readonly since: number;
        readonly expiresAt?: number | undefined;
      }
    | undefined;
};

/** Открытая задача целиком — чтобы назвать её в сверке такой, как лежит. */
export type HeldAppTask = OpenedAppTask & {
  readonly polis: { readonly polisId: string };
  readonly text: string;
  readonly goal?: { readonly projectId: string } | undefined;
  /** День «сделать до». */
  readonly due?: string | undefined;
  readonly app?:
    | { readonly refs: Readonly<Record<string, string>> }
    | undefined;
  readonly people?:
    | readonly {
        readonly person: { readonly personId: string };
        readonly declinedAt?: number | undefined;
      }[]
    | undefined;
};

/** Что о деле знают и список школы, и polis. */
export type KnownAppTask = {
  readonly key: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly expiresAt?: number | undefined;
};

/** Назвать ли дело таким, как оно лежит в polis. */
export type KeepsAppTask = (task: KnownAppTask) => boolean;

export type AppTaskSynced = OutputOf<typeof SyncAppTasksUcDef>;
