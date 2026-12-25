import type { Timestamp } from 'dmg-core';

/** Вид задачи потока, которую откроет первая сверка. */
export type SignalKind = 'stream.startDue' | 'stream.completable';

/** Строка отчёта до выкатки: поток и задача, которая для него откроется. */
export type SignalRow = {
  readonly streamId: string;
  readonly title: string;
  readonly kind: SignalKind;
};

/** Открытая задача, которую снимет откат: `uuid` и вид. */
export type OpenSignalTask = {
  readonly uuid: string;
  readonly kind: SignalKind;
};

/** Разобранные аргументы запуска. */
export type SignalArgs = {
  readonly rollback: boolean;
  readonly apply: boolean;
  readonly at: Timestamp;
};
