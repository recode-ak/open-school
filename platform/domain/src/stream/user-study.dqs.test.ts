import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { testUuid } from 'dmg-core/testing';
import { SchoolDay } from './school-day';
import { StudentAr } from './student/student.ar';
import {
  closedSession,
  completed,
  DAY,
  MINUTE,
  STEP_1,
  STREAM,
  stored,
  T0,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { UserStudyDqs } from './user-study.dqs';

// Сводка человека «Учёба»: сборка строк участий и итогов из записей человека.
// Строка участия — только запись и поток (`{studentId, streamId}`): исход, даты,
// шаги и время — в `getStudentProgress` и `getStream`, здесь их нет. Здесь —
// сборка, а не правила частей: моменты — Ar, дни и недели — `StudyCalendar`.
// Зона школы — Asia/Oral (UTC+5); T0 — понедельник 2026-06-01, 15:00 по школе.

const SCHOOL_DAY = new SchoolDay(LocalZone.of('Asia/Oral'));
const WEEK = 7 * DAY;
/** «Сейчас» для сборки: через 100 дней — далеко после всех записей тестов. */
const AT = T0 + 100 * DAY;

const OTHER_STREAM = testUuid(2, '22222222');
const THIRD_STREAM = testUuid(3, '22222222');

/** Момент `week`-й недели от T0 (T0 — понедельник), `days` суток позже. */
const inWeek = (week: number, days = 0) => T0 + week * WEEK + days * DAY;

/** Шаги, завершённые в моменты `ats` (у каждого свой id: учебной работой считаются все). */
const workedAt = (...ats: number[]): StudentState['steps'] =>
  ats.map((at, i) => completed(testUuid(100 + i), at - MINUTE, at));

let counter = 0;
/** Запись человека с уникальным uuid; поток и поля — через `extra`. */
const record = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => {
  counter += 1;
  return StudentAr.restore(
    stored(status, { uuid: testUuid(counter), ...extra }),
  );
};

/** Сборка «сейчас» = AT по зоне школы. */
const build = (records: readonly StudentAr[], at = AT) =>
  new UserStudyDqs(records).build(SCHOOL_DAY, at);

describe('UserStudyDqs.build — строки потоков', () => {
  it('заявки и отклонённые в ответ не входят; причина отказа не просачивается', () => {
    const member = record('active');
    const result = build([
      member,
      record('requested', { streamId: OTHER_STREAM }),
      record('declined', {
        streamId: THIRD_STREAM,
        declineReason: 'ПРИЧИНА-ОТКАЗА',
      }),
    ]);

    expect(result.streams.map((row) => row.studentId)).toEqual([member.uuid]);
    expect(JSON.stringify(result)).not.toContain('ПРИЧИНА-ОТКАЗА');
  });

  it('строка участия — ровно запись и поток: ни названия, ни дат, ни исхода, ни шагов, ни времени (они в getStudentProgress и getStream)', () => {
    const own = record('active', {
      steps: [completed(STEP_1, T0, T0 + MINUTE)],
      studySessions: [closedSession(T0 - MINUTE, T0 + 30 * MINUTE, 'self')],
    });
    const left = record('abandoned', {
      streamId: OTHER_STREAM,
      abandonDetails: { who: 'mentor', cause: 'inactivity' },
    });
    const graduate = record('advanced', {
      streamId: THIRD_STREAM,
      completedAt: T0 + 2 * DAY,
    });

    const rows = build([own, left, graduate]).streams;

    expect<unknown>(
      Object.fromEntries(rows.map((row) => [row.studentId, row])),
    ).toStrictEqual({
      [own.uuid]: { studentId: own.uuid, streamId: STREAM },
      [left.uuid]: { studentId: left.uuid, streamId: OTHER_STREAM },
      [graduate.uuid]: { studentId: graduate.uuid, streamId: THIRD_STREAM },
    });
  });

  it('порядок как у OwnStudentDqs.ordered(): живая первой, затем свежие сверху', () => {
    const old = record('abandoned', { enrolledAt: T0 });
    const fresh = record('advanced', { enrolledAt: T0 + 2 * DAY });
    const live = record('active', { enrolledAt: T0 + DAY });

    const ids = build([old, fresh, live]).streams.map((row) => row.studentId);

    expect(ids).toEqual([live.uuid, fresh.uuid, old.uuid]);
  });
});

describe('UserStudyDqs.build — итоги summary', () => {
  it('нет участий — ответ без summary; заявки и отклонённые участием не считаются', () => {
    expect(build([])).toStrictEqual({ streams: [] });
    expect(build([record('requested'), record('declined')])).toStrictEqual({
      streams: [],
    });
  });

  it('since — самое раннее зачисление среди участий; ранняя заявка не в счёт', () => {
    const result = build([
      record('active', { enrolledAt: T0 + 5 * DAY }),
      record('abandoned', { enrolledAt: T0 + 2 * DAY }),
      record('requested', { enrolledAt: T0 - 10 * DAY }),
    ]);

    expect(result.summary?.since).toBe(T0 + 2 * DAY);
  });

  it('нет моментов учёбы — summary только с since, без lastStudyAt, studyDays и rhythm', () => {
    const result = build([
      record('active', {
        steps: [
          { ...completed(STEP_1, T0, T0), completionSource: 'content_sync' },
        ],
      }),
    ]);

    expect(result.summary).toStrictEqual({ since: T0 });
  });

  it('lastStudyAt — последний момент по всем записям; studyDays — различные дни школы между записями', () => {
    // Записи 1 и 2: оба занимались во вторник (2 июня); у записи 2 ещё четверг.
    const tuesday = inWeek(0, 1);
    const thursday = inWeek(0, 3);
    const result = build([
      record('active', { steps: workedAt(tuesday, tuesday + 60 * MINUTE) }),
      record('advanced', {
        completedAt: thursday,
        steps: workedAt(tuesday + 120 * MINUTE, thursday),
      }),
    ]);

    expect(result.summary?.lastStudyAt).toBe(thursday);
    expect(result.summary?.studyDays).toBe(2);
  });
});

describe('UserStudyDqs.build — ритм (от 4 недель периода)', () => {
  const rhythmOf = (...records: StudentAr[]) => build(records).summary?.rhythm;

  it('период 3 недели — ритма нет', () => {
    const three = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(2)),
      updatedAt: inWeek(2, 1),
    });

    expect(rhythmOf(three)).toBeUndefined();
    expect('rhythm' in (build([three]).summary ?? {})).toBe(false);
  });

  it('период 4 недели — ритм есть: период, активные недели, длиннейшая серия', () => {
    const four = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(3)),
      updatedAt: inWeek(3, 1),
    });

    expect(rhythmOf(four)).toStrictEqual({
      periodWeeks: 4,
      activeWeeks: 2,
      longestStreak: 1,
    });
  });

  it('пауза между потоками в период не входит и не рвёт «активные»: 2+2 недели → период 4, а не 8', () => {
    const first = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(1)),
      updatedAt: inWeek(1, 1),
    });
    const second = record('abandoned', {
      steps: workedAt(inWeek(6), inWeek(7)),
      updatedAt: inWeek(7, 1),
    });

    expect(rhythmOf(first, second)).toStrictEqual({
      periodWeeks: 4,
      activeWeeks: 4,
      longestStreak: 2,
    });
  });

  it('активные недели входят в период, даже если запись «закончилась» раньше последнего занятия', () => {
    const early = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(3)),
      updatedAt: inWeek(0),
    });

    expect(rhythmOf(early)).toStrictEqual({
      periodWeeks: 4,
      activeWeeks: 2,
      longestStreak: 1,
    });
  });

  it('живая запись тянется до «сейчас»: занятие в 0-й неделе, сейчас — 3-я неделя → период 4', () => {
    const live = record('active', { steps: workedAt(inWeek(0)) });

    expect(build([live], inWeek(3, 1)).summary?.rhythm).toStrictEqual({
      periodWeeks: 4,
      activeWeeks: 1,
      longestStreak: 1,
    });
  });

  it('запись без занятий отрезка не даёт: её длинная «жизнь» период не растягивает', () => {
    const worked = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(3)),
      updatedAt: inWeek(3, 1),
    });
    const idle = record('abandoned', { updatedAt: inWeek(10) });

    expect(rhythmOf(worked, idle)?.periodWeeks).toBe(4);
  });

  it('просьба вернуться после ухода период не растягивает: конец — день ухода (К-19)', () => {
    const asked = record('abandoned', {
      steps: workedAt(inWeek(0), inWeek(2)),
      updatedAt: inWeek(9),
      returnRequest: { at: inWeek(9), leftAt: inWeek(2, 1) },
    });

    expect(rhythmOf(asked)).toBeUndefined();
  });
});
