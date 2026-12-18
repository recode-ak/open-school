import type { StreamProgressSummary } from './stream-progress.types';

const ZERO: StreamProgressSummary = {
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
};

/**
 * Действия над сводками исходов потока (объект, не класс: состояния нет,
 * `noStaticOnlyClass`). Сумма сохраняет инварианты: `total` — сумма исходов,
 * `awaitingOutcome` и `paused` — части `studying`.
 */
export const StreamProgressSummaries = {
  /** Сумма сводок поле за полем; пустой список — нули; входные не меняются. */
  sum(list: readonly StreamProgressSummary[]): StreamProgressSummary {
    return list.reduce<StreamProgressSummary>(
      (acc, s) => ({
        total: acc.total + s.total,
        studying: acc.studying + s.studying,
        left: acc.left + s.left,
        passed: acc.passed + s.passed,
        notMastered: acc.notMastered + s.notMastered,
        unfinished: acc.unfinished + s.unfinished,
        awaitingOutcome: acc.awaitingOutcome + s.awaitingOutcome,
        paused: acc.paused + s.paused,
      }),
      ZERO,
    );
  },
};
