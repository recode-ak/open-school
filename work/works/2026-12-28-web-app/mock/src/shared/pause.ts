/**
 * Пауза в учёбе. Правила школы: берёт и продлевает сам студент, срок — в днях,
 * последний день в паузу входит, дней за поток — не больше срока без занятий.
 */
import type { Day, StudentRecord, StudyPause } from '../../data/mock.types.ts';
import { lastSession } from './facts.ts';
import { addDays, dayOf, daysBetween } from './time.ts';

export const pauseNow = (record: StudentRecord): StudyPause | null =>
  record.pauses.find(({ ended }) => ended === null) ?? null;

/** Дней в паузе; кончилась занятием — по день занятия, но не меньше одного. */
export const pauseDays = (pause: StudyPause, timeZone: string): number => {
  const end = pause.ended
    ? dayOf(Date.parse(pause.ended.at), timeZone)
    : addDays(pause.lastDay, 1);
  return Math.max(1, daysBetween(dayOf(Date.parse(pause.takenAt), timeZone), end));
};

type Days = {
  /** Дней пауз взято за поток, из скольких и сколько осталось. */
  readonly used: number;
  readonly total: number;
  readonly left: number;
};

/** Продлевают встык: новые дни идут за последним днём нынешней паузы. */
export type PauseTerms = Days & {
  readonly kind: 'new' | 'extend';
  /** День, после которого пойдут новые дни. */
  readonly after: Day;
};

export type PauseOffer =
  | PauseTerms
  | (Days & {
      readonly kind: 'none';
      readonly reason: 'in-session' | 'finished' | 'no-days';
    });

export const pauseOffer = (
  record: StudentRecord,
  total: number,
  now: number,
  timeZone: string,
): PauseOffer => {
  const used = record.pauses.reduce((sum, pause) => sum + pauseDays(pause, timeZone), 0);
  const days = { used, total, left: Math.max(0, total - used) };
  if (lastSession(record)?.closed === null)
    return { ...days, kind: 'none', reason: 'in-session' };
  if (record.currentStepId === null)
    return { ...days, kind: 'none', reason: 'finished' };
  if (days.left === 0) return { ...days, kind: 'none', reason: 'no-days' };
  const current = pauseNow(record);
  return current
    ? { ...days, kind: 'extend', after: current.lastDay }
    : { ...days, kind: 'new', after: addDays(dayOf(now, timeZone), -1) };
};

/** Последний день паузы, если взять столько дней. */
export const lastPauseDay = (terms: PauseTerms, days: number): Day =>
  addDays(terms.after, days);

export const takePause = (
  record: StudentRecord,
  days: number,
  total: number,
  now: number,
  timeZone: string,
): StudentRecord => {
  const offer = pauseOffer(record, total, now, timeZone);
  if (offer.kind === 'none') throw new Error(`Паузу взять нельзя: ${offer.reason}`);
  if (days < 1 || days > offer.left) throw new Error(`Дней паузы: ${days}`);
  const lastDay = lastPauseDay(offer, days);
  return {
    ...record,
    standing: 'paused',
    idle: null,
    pauses:
      offer.kind === 'extend'
        ? record.pauses.map((pause) =>
            pause.ended === null ? { ...pause, lastDay } : pause,
          )
        : [
            ...record.pauses,
            { takenAt: new Date(now).toISOString(), lastDay, ended: null },
          ],
  };
};
