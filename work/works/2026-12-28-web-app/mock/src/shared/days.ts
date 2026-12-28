/** Занятия по дням: что было в каждый из последних дней. */
import type { Day, ModuleInfo, StudentRecord } from '../../data/mock.types.ts';
import { feedOf } from './feed.ts';
import { addDays, dayOf } from './time.ts';

/**
 * `unknown` — раньше журнала занятий, который есть: это не «не занимался».
 * `before` и `after` — человека в потоке ещё или уже нет.
 */
export type DayMark = 'studied' | 'paused' | 'none' | 'unknown' | 'before' | 'after';

export type StudyDay = {
  readonly day: Day;
  readonly mark: DayMark;
  /** Шагов пройдено за день. */
  readonly steps: number;
};

/** Последние `count` дней, сегодняшний — последним. */
export const studyDays = (
  record: StudentRecord,
  module: ModuleInfo,
  now: number,
  timeZone: string,
  count: number,
): readonly StudyDay[] => {
  const dayAt = (moment: string) => dayOf(Date.parse(moment), timeZone);
  const today = dayOf(now, timeZone);
  const enrolled = dayAt(record.enrolledAt);
  const left = record.left ? dayAt(record.left.at) : null;
  const first = record.sessions[0];
  const knownFrom =
    first === undefined || feedOf(record, module, timeZone).fromStart
      ? enrolled
      : dayAt(first.startedAt);

  const steps = new Map<Day, number>();
  for (const { startedAt, completed } of record.sessions) {
    const day = dayAt(startedAt);
    steps.set(day, (steps.get(day) ?? 0) + completed.length);
  }
  const isPaused = (day: Day) =>
    record.pauses.some(
      ({ takenAt, lastDay, ended }) =>
        day >= dayAt(takenAt) &&
        day <= lastDay &&
        (ended === null || day < dayAt(ended.at)),
    );
  const markOf = (day: Day): DayMark => {
    if (steps.has(day)) return 'studied';
    if (day < enrolled) return 'before';
    if (left !== null && day > left) return 'after';
    if (isPaused(day)) return 'paused';
    return day < knownFrom ? 'unknown' : 'none';
  };

  return Array.from({ length: count }, (_, index) => {
    const day = addDays(today, index - count + 1);
    return { day, mark: markOf(day), steps: steps.get(day) ?? 0 };
  });
};
