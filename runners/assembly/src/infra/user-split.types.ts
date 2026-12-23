import type { UserSplitFile } from './user-split-file';

/** Куда переносить: `forward` — к участникам, `back` — обратно в записи людей. */
export type SplitDirection = 'forward' | 'back';

/** Запись файла, как она лежит: без разбора схемой. */
export type SplitRow = Readonly<Record<string, unknown>>;

/** Что не так и где: место называется, значение — нет (в записях данные людей). */
export type SplitIssue = {
  /** Файл относительно каталога данных. */
  readonly file: string;
  /** uuid записи или её индекс; нет — о файле целиком. */
  readonly record?: string;
  readonly field?: string;
  readonly problem: string;
};

/** Числа предпросмотра; люди — только uuid. */
export type SplitSummary = {
  readonly people: number;
  /** Сколько записей прежнего вида. */
  readonly old: number;
  readonly moderators: readonly string[];
  readonly authors: readonly string[];
  readonly channels: {
    readonly open: number;
    readonly blocked: number;
    readonly unknown: number;
  };
  /** Участников: будет после переноса прежних записей либо уже есть. */
  readonly members: number;
  /** Участники, чьего человека в файле людей нет; перед переносом вперёд — пусто. */
  readonly orphans: readonly string[];
  /** Пометки прав не дают и в новый вид не переходят; `GUEST` — рядом с другой ролью. */
  readonly dropped: {
    readonly GUEST: number;
    readonly SUBSCRIBER: number;
    readonly MENTOR: number;
  };
  /** Номеров Telegram, которые записаны больше чем у одного человека. */
  readonly twins: number;
  /** Из них с разными правами — uuid людей каждого номера. */
  readonly twinsApart: readonly (readonly string[])[];
};

/** Чем кончилась запись; `mismatch` — записано, но сверка не сошлась. */
export type SplitOutcome =
  | { readonly kind: 'done' }
  | { readonly kind: 'nothing' }
  | { readonly kind: 'changed' }
  | { readonly kind: 'blocked'; readonly issues: readonly SplitIssue[] }
  | { readonly kind: 'mismatch'; readonly issues: readonly SplitIssue[] };

/** Что лежит в каталоге и можно ли переносить; по нему же — «файлы те же». */
export type SplitPreview = {
  readonly users: UserSplitFile;
  readonly members: UserSplitFile;
  /** Есть хоть одна — запись откажет. */
  readonly blockers: readonly SplitIssue[];
  /** Есть что переносить: записи другого вида, чем нужен. */
  readonly needed: boolean;
  /** Нет — людей не прочесть. */
  readonly summary?: SplitSummary;
};

/** Зовётся после записи каждого файла, до сверки: путь относительно каталога. */
export type SplitWritten = (file: string) => void;
