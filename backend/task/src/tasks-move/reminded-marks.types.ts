/** Прежняя запись задачи — то, что нужно отметке. */
export type PastTask = {
  readonly uuid: string;
  /** С какого мига ждёт. */
  readonly createdAt: number;
  readonly kind: string;
  readonly key: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly executorId: string;
  readonly status: 'open' | 'closed';
  readonly remindedAt?: number | undefined;
};

/** Открытое дело школы в polis: по виду и ключу узнаётся прежняя запись. */
export type OpenTask = {
  readonly taskId: string;
  readonly app?: { readonly kind: string; readonly key: string } | undefined;
};

/** Дело и человек, которому о нём напоминали. */
export type Reminded = {
  readonly task: {
    readonly taskId: string;
    readonly kind: string;
    readonly key: string;
    readonly refs: Readonly<Record<string, string>>;
    readonly since: number;
  };
  readonly personId: string;
  readonly at: number;
};
