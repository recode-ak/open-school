import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { MENTOR, STREAM } from '../stream/stream.fixture';
import { StudyDayAr } from './study-day.ar';
import { StudyDayEvents } from './study-day.events';
import type { StreamDaySummary, StudyWork } from './study-day.types';

// Учебный день потока помнит, что сводка ушла, и публикует её события. Что в
// сводке — считает `StudyDayDqs`; id выводит прикладной слой (`StudyDayId`).

const UUID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const DAY = '2026-12-29';
const T0 = Date.UTC(2026, 11, 29, 17);
const T1 = T0 + 10 * 60 * 1000;

const student = (n: number) => ({
  studentId: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${n}`,
  userId: `bbbbbbbb-bbbb-4bbb-8bbb-00000000000${n}`,
});
const work: StudyWork = {
  steps: 14,
  minutes: 100,
  lessons: { finished: ['Массивы'], started: ['Объекты'] },
  projects: { finished: [], started: [] },
  lesson: 'Объекты',
};
/** О дне потока — то, что уходит ментору. */
const stream = (
  extra: Partial<StreamDaySummary> = {},
): Omit<StreamDaySummary, 'students'> => ({
  streamTitle: 'Основы JS',
  mentorId: MENTOR,
  total: 10,
  studiedYesterday: 3,
  studied: [],
  absent: [],
  ...extra,
});

const fresh = () =>
  expectOk(StudyDayAr.create({ uuid: UUID, streamId: STREAM, day: DAY }, T0));
const place = { studyDayId: UUID, streamId: STREAM, day: DAY };

describe('StudyDayAr.create', () => {
  it('новый день: поток и день из входа, сводки не было, событий нет', () => {
    const ar = fresh();

    expect(ar.snapshot()).toStrictEqual({
      uuid: UUID,
      streamId: STREAM,
      day: DAY,
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
    expect(ar.isSummarySent()).toBe(false);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudyDayAr.sendSummary', () => {
  it('событие на каждого занимавшегося и одно о потоке', () => {
    const ar = fresh();
    const day = stream({
      studied: [
        {
          ...student(1),
          steps: 14,
          minutes: 100,
          finishedLessons: 1,
          finishedProjects: [],
        },
      ],
      absent: [
        { ...student(3), lastStep: { day: '2026-12-26', isYesterday: false } },
      ],
    });

    const sent = ar.sendSummary(
      {
        ...day,
        students: [
          { ...student(1), work, yesterday: 4, average: 9 },
          { ...student(2), work },
        ],
      },
      T1,
    );

    expect(expectOk(sent)).toBe('sent');
    expect(ar.isSummarySent()).toBe(true);
    expect(ar.snapshot()).toMatchObject({ summarySentAt: T1, version: 1 });
    expect(ar.pullEvents()).toEqual([
      StudyDayEvents.studentSummaryDue.make({
        ...place,
        streamTitle: 'Основы JS',
        ...student(1),
        work,
        yesterday: 4,
        average: 9,
      }),
      StudyDayEvents.studentSummaryDue.make({
        ...place,
        streamTitle: 'Основы JS',
        ...student(2),
        work,
      }),
      StudyDayEvents.streamSummaryDue.make({ ...place, ...day }),
    ]);
  });

  it('никто не занимался — одно событие, о потоке', () => {
    const ar = fresh();

    expectOk(ar.sendSummary({ ...stream(), students: [] }, T1));

    expect(ar.pullEvents()).toEqual([
      StudyDayEvents.streamSummaryDue.make({ ...place, ...stream() }),
    ]);
  });

  it('сводка уже ушла — unchanged: ни события, ни записи', () => {
    const ar = StudyDayAr.restore({
      ...fresh().snapshot(),
      summarySentAt: T0,
      version: 1,
    });

    expect(expectOk(ar.sendSummary({ ...stream(), students: [] }, T1))).toBe(
      'unchanged',
    );

    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot()).toMatchObject({ summarySentAt: T0, version: 1 });
  });
});

describe('StudyDayAr — запись дня в polis', () => {
  const ASKER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const begun = () => {
    const ar = fresh();
    expectOk(ar.beginReport(T1));
    return ar;
  };

  it('начало записи — отметка «ждёт»; повтор ничего не меняет', () => {
    const ar = begun();

    expect(ar.reportStatus()).toBe('pending');
    expect(expectOk(ar.beginReport(T1))).toBe('unchanged');
    expect(ar.pullEvents()).toEqual([]);
  });

  it.each(['sent', 'skipped', 'erased'] as const)(
    'ответ polis: «ждёт» → %s',
    (outcome) => {
      const ar = begun();

      expect(expectOk(ar.settleReport(outcome, T1))).toBe('changed');
      expect(ar.reportStatus()).toBe(outcome);
    },
  );

  it('ответ polis без начатой записи ничего не меняет', () => {
    const ar = fresh();

    expect(expectOk(ar.settleReport('sent', T1))).toBe('unchanged');
    expect(ar.reportStatus()).toBeUndefined();
  });

  it('просьба стереть: запомнено, кто просил; повтор — без изменений', () => {
    const ar = begun();
    expectOk(ar.settleReport('sent', T1));

    expect(expectOk(ar.askErase(ASKER, T1))).toBe('changed');
    expect(ar.snapshot().report).toStrictEqual({
      status: 'erasing',
      askedBy: ASKER,
    });
    expect(expectOk(ar.askErase(MENTOR, T1))).toBe('unchanged');
    expect(ar.snapshot().report?.askedBy).toBe(ASKER);
  });

  it('просьба стереть день без отметки (отметка потеряна) тоже принята', () => {
    const ar = fresh();

    expectOk(ar.askErase(ASKER, T1));

    expect(ar.reportStatus()).toBe('erasing');
  });

  it('стёрто по просьбе: кто просил, остаётся; снова стереть и писать нечего', () => {
    const ar = begun();
    expectOk(ar.askErase(ASKER, T1));

    expect(expectOk(ar.settleReport('erased', T1))).toBe('changed');
    expect(ar.snapshot().report).toStrictEqual({
      status: 'erased',
      askedBy: ASKER,
    });
    expect(expectOk(ar.askErase(ASKER, T1))).toBe('unchanged');
    expect(expectOk(ar.beginReport(T1))).toBe('unchanged');
  });

  it('пока просят стереть, поздний ответ о записи просьбу не затирает', () => {
    const ar = begun();
    expectOk(ar.askErase(ASKER, T1));

    expect(expectOk(ar.settleReport('sent', T1))).toBe('unchanged');
    expect(ar.reportStatus()).toBe('erasing');
  });
});
