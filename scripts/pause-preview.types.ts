import type { Timestamp } from 'dmg-core';

/** Отметка простоя на диске: кому и когда сообщено (`inactivity_warn_student` / `inactivity_warn_mentor`). */
export type PriorNotice = {
  readonly kind: string;
  readonly sentAt: Timestamp;
};

/**
 * Цепочка простоя записи, как лежит на диске (сырое чтение, не агрегат):
 * отметки, решение «Напомнить позже» и предупреждения о записи «перестал
 * учиться».
 */
export type PriorChain = {
  readonly notices: readonly PriorNotice[];
  readonly mentorKeep?: { readonly at: Timestamp; readonly until?: Timestamp };
  readonly lapseWarnings?: {
    readonly studentAt: Timestamp;
    readonly mentorAt?: Timestamp;
  };
};

/**
 * Простой записи для прежнего правила обхода: идёт ли он (`goes` — учится,
 * поток идёт, итога не ждёт), с какого момента (`since` — `idleSince()`),
 * зачисление (дни, если `since` нет), срок потока и цепочка с диска.
 */
export type PriorIdle = {
  readonly goes: boolean;
  readonly since?: Timestamp;
  readonly enrolledAt: Timestamp;
  readonly termDays: number;
  readonly chain: PriorChain;
};

/** Что пришлёт прежний обход: задачи и записи — по именам правила `v0.28.0`. */
export type PriorSend =
  | 'stalled'
  | 'idle'
  | 'lapseWarning'
  | 'lapseReported'
  | 'record';

/**
 * Первая ночь прежнего обхода: его момент, дни простоя без вычета пауз,
 * что он пришлёт и когда запишет «перестал учиться», если учёба так и
 * будет стоять (нет — простоя или начала простоя нет).
 */
export type PriorNight = {
  readonly sweepAt: Timestamp;
  readonly days: number;
  readonly sends: readonly PriorSend[];
  readonly recordAt?: Timestamp;
};

/** Строка списка выпуска: у кого ближайший обход откроет «Учёба стоит». */
export type ReleaseRow = {
  readonly streamTitle: string;
  readonly name: string;
  readonly days: number;
  readonly sweepAt: Timestamp;
};

/** Пауза строки отката: идёт сейчас или кончилась сроком в этом простое. */
export type PauseKind = 'current' | 'term';

/**
 * Строка списка отката: человек с паузой, её последний день по зоне школы и
 * что пришлёт прежний обход в первую ночь (дни — без вычета пауз; момент ночи — `PriorSweep.sweepAfter`).
 */
export type RollbackRow = {
  readonly streamTitle: string;
  readonly name: string;
  readonly pause: PauseKind;
  readonly lastDay: string;
  /** Ментору сообщено о конце этой паузы (`mentorToldUntil`). */
  readonly mentorTold: boolean;
  readonly days: number;
  readonly sends: readonly PriorSend[];
  readonly recordAt?: Timestamp;
};
