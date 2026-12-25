import type { Timestamp } from 'dmg-core';

/** Разобранные аргументы запуска. */
export type TouchesArgs = {
  readonly at: Timestamp;
};

/** Число по ключу (вид задачи, роль, чего ждёт запись). */
export type Counts = ReadonlyMap<string, number>;

/** Блок отчёта: общее число и разбивка. */
export type TouchesBlock = {
  readonly total: number;
  readonly by: Counts;
};

/** Сводки утреннего прогона: сколько исполнителей, строк и каких видов. */
export type SummariesBlock = TouchesBlock & {
  readonly executors: number;
};

/** Вести ждущему: всего, из них по задаче напоминали впервые, и по `what`. */
export type WaitBlock = TouchesBlock & {
  readonly first: number;
};

/** Что уйдёт людям на ближайшем прогоне `remindTasks`. */
export type TouchesReport = {
  readonly runAt: Timestamp;
  readonly expired: TouchesBlock;
  readonly windowNotices: TouchesBlock;
  readonly summaries: SummariesBlock;
  readonly waits: WaitBlock;
};
