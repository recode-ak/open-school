import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { expectOk } from 'dmg-core/testing';
import { SchoolDay } from '../school-day';
import { StudentAr } from './student.ar';
import { StudentEvents } from './student.events';
import {
  completed,
  issued,
  STEP_1,
  STREAM,
  STUDENT,
  stored,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';
import type { InactivityFacts } from './student.types';

// SC-8, К-14 (п2 Ф2): записан до запуска потока (`activeSince` записи =
// `launchedAt` потока) и с запуска ни одного занятия — дело «Учёба стоит» на
// первом обходе, когда от запуска прошли целые сутки (2-й день, 09:00 школы),
// а не на 3-й день; сутки для текста — от запуска вверх (`notStartedDays`).
// Принятому в идущий поток, возвращённому, хоть раз занимавшемуся и потоку без
// `launchedAt` (запущен до выкатки) — прежнее правило 3 дней. Обход — 04:00
// UTC (09:00 школы, UTC+5).

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Запуск 1 дек. в 19:00 школы. */
const LAUNCH = Date.UTC(2026, 11, 1, 14);
/** Обход дня `day` декабря — 09:00 школы. */
const sweepOn = (day: number) => Date.UTC(2026, 11, day, 4);

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

const RUNNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
  launchedAt: LAUNCH,
};
const LEGACY: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};

/** Учится; шаг выдан при `since` (запуск, одобрение, возврат), занятий нет. */
const learner = (since: number, extra: Partial<StudentState> = {}) =>
  StudentAr.restore(
    stored('active', {
      enrolledAt: LAUNCH - 6 * DAY,
      activeSince: since,
      steps: [issued(STEP_1, since)],
      ...extra,
    }),
  );

const sweep = (ar: StudentAr, at: number, facts: InactivityFacts) => {
  if (!ar.needsInactivityNotice(at, facts)) return [];
  expectOk(ar.noticeInactivity(at, facts, ORAL));
  return ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);
};

describe('StudentAr — записан до запуска и не начинал (SC-8)', () => {
  it('2 дек. 09:00 (14 ч от запуска) — ничего; 3 дек. 09:00 (38 ч) — «Учёба стоит»', () => {
    const ar = learner(LAUNCH);

    expect(sweep(ar, sweepOn(2), RUNNING)).toEqual([]);
    expect(sweep(ar, sweepOn(3), RUNNING)).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 1 }],
    ]);
  });

  it('сутки для текста — от запуска вверх: 38 ч → 2, на карточке растут (62 ч → 3)', () => {
    const ar = learner(LAUNCH);

    expect(ar.idleState(sweepOn(3), RUNNING).notStartedDays).toBe(2);
    expect(ar.idleState(sweepOn(4), RUNNING).notStartedDays).toBe(3);
  });

  it('принят в идущий поток (activeSince позже запуска) — прежнее правило: на 2-й день от приёма ничего, на 3-й — дело', () => {
    const approved = LAUNCH + 2 * DAY;
    const ar = learner(approved);

    expect(sweep(ar, sweepOn(5), RUNNING)).toEqual([]);
    expect(ar.idleState(sweepOn(5), RUNNING).notStartedDays).toBeUndefined();
    expect(sweep(ar, sweepOn(7), RUNNING)).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 3 }],
    ]);
  });

  it('поток без launchedAt (запущен до выкатки) — прежнее правило 3 дней', () => {
    const ar = learner(LAUNCH);

    expect(sweep(ar, sweepOn(3), LEGACY)).toEqual([]);
    expect(ar.idleState(sweepOn(3), LEGACY).notStartedDays).toBeUndefined();
    expect(sweep(ar, sweepOn(5), LEGACY)).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 3 }],
    ]);
  });

  it('одно занятие было (шаг отмечен после запуска) — не «не начинал»: 3 дек. ничего', () => {
    const ar = learner(LAUNCH, {
      steps: [completed(STEP_1, LAUNCH, LAUNCH + HOUR)],
    });

    expect(sweep(ar, sweepOn(3), RUNNING)).toEqual([]);
    expect(ar.idleState(sweepOn(3), RUNNING).notStartedDays).toBeUndefined();
  });
});
