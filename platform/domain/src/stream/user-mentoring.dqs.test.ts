import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { testUuid } from 'dmg-core/testing';
import { SchoolDay } from './school-day';
import { StreamAr } from './stream/stream.ar';
import { stored as streamStored } from './stream/stream.fixture';
import type { StreamState } from './stream/stream.state';
import { StreamProgressDqs } from './stream-progress.dqs';
import { StudentAr } from './student/student.ar';
import { DAY, STREAM, stored, T0 } from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { UserMentoringDqs } from './user-mentoring.dqs';

// Сводка человека «Менторство»: по потокам ментора и участникам этих
// потоков. Выбор записи человека в потоке — `OwnStudentDqs.inStream`
// (own-student.dqs.test.ts); здесь — строка потока, счёт людей и `breakdown`
// (единый словарь исходов — как у шапки «Студентов»; считает `StreamProgressDqs`,
// инвариант сумм — stream-progress-summary.test.ts).

const SECOND_STREAM = testUuid(2, '22222222');
const UNKNOWN_STREAM = testUuid(9, '22222222');

const stream = (extra: Partial<StreamState> = {}) =>
  StreamAr.restore(streamStored('active', extra));

let counter = 0;
/** Запись человека `person` (1, 2, …) в потоке `streamId`. */
const record = (
  person: number,
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => {
  counter += 1;
  return StudentAr.restore(
    stored(status, {
      uuid: testUuid(counter, 'a0000000'),
      userId: testUuid(person, 'b0000000'),
      streamId: STREAM,
      ...extra,
    }),
  );
};

const left = (cause: 'voluntary' | 'by_mentor' | 'inactivity') => ({
  abandonDetails: {
    who: cause === 'voluntary' ? ('self' as const) : ('mentor' as const),
    cause,
  },
});

const AT = T0 + 5 * DAY;
const ZERO = {
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
};
const SCHOOL_DAY = new SchoolDay(LocalZone.of('Asia/Oral'));
/** Полис потока — как его выводит сервер. */
const polisOf = (streamId: string) => testUuid(`полис ${streamId}`);
const build = (streams: readonly StreamAr[], students: readonly StudentAr[]) =>
  new UserMentoringDqs(streams, students, SCHOOL_DAY, polisOf).build(AT);

describe('UserMentoringDqs.build — строка потока', () => {
  it('поток как есть: название, статус, старт, завершение, breakdown', () => {
    const completedStream = stream({
      status: 'completed',
      completedAt: T0 + 30 * DAY,
    });

    const [row] = build(
      [completedStream],
      [record(1, 'advanced'), record(2, 'unfinished')],
    ).streams;

    expect(row).toStrictEqual({
      ...{ streamId: STREAM, polisId: polisOf(STREAM) },
      title: 'Поток JS-1',
      status: 'completed',
      startDate: completedStream.view().startDate,
      completedAt: T0 + 30 * DAY,
      breakdown: {
        total: 2,
        studying: 0,
        left: 0,
        passed: 1,
        notMastered: 0,
        unfinished: 1,
        awaitingOutcome: 0,
        paused: 0,
      },
    });
  });

  it('breakdown строки равен сводке StreamProgressDqs по записям того же потока (заявки и чужой поток не входят)', () => {
    const second = stream({ uuid: SECOND_STREAM });
    const mine = [
      record(1, 'active'),
      record(2, 'advanced'),
      record(3, 'abandoned', left('voluntary')),
      record(4, 'requested'),
    ];
    const foreign = record(5, 'active', { streamId: SECOND_STREAM });

    const { streams } = build([stream(), second], [...mine, foreign]);

    expect(streams.find((r) => r.streamId === STREAM)?.breakdown).toEqual(
      new StreamProgressDqs(stream(), mine, SCHOOL_DAY).build(AT).summary,
    );
    expect(
      streams.find((r) => r.streamId === SECOND_STREAM)?.breakdown,
    ).toEqual(
      new StreamProgressDqs(second, [foreign], SCHOOL_DAY).build(AT).summary,
    );
  });

  it('несколько потоков: у каждого свой breakdown', () => {
    const second = stream({ uuid: SECOND_STREAM, title: 'Поток JS-2' });

    const result = build(
      [stream(), second],
      [
        record(1, 'active'),
        record(2, 'active'),
        record(3, 'abandoned', {
          streamId: SECOND_STREAM,
          ...left('inactivity'),
        }),
      ],
    );
    const rowOf = (streamId: string) =>
      result.streams.find((row) => row.streamId === streamId);

    expect(rowOf(STREAM)?.breakdown).toMatchObject({ total: 2, studying: 2 });
    expect(rowOf(SECOND_STREAM)?.breakdown).toMatchObject({
      total: 1,
      left: 1,
    });
  });

  it('порядок потоков — по startDate убыванию: свежие сверху, независимо от порядка входа', () => {
    const oldest = stream({ uuid: testUuid(3, '22222222'), startDate: T0 });
    const newest = stream({
      uuid: testUuid(4, '22222222'),
      startDate: T0 + 20 * DAY,
    });
    const middle = stream({
      uuid: testUuid(5, '22222222'),
      startDate: T0 + 10 * DAY,
    });

    const ids = build([oldest, newest, middle], []).streams.map(
      (row) => row.streamId,
    );

    expect(ids).toEqual([newest.uuid, middle.uuid, oldest.uuid]);
  });

  it('поток без участников — нулевой breakdown; summary есть', () => {
    const result = build([stream()], []);

    expect(result.streams).toStrictEqual([
      {
        ...{ streamId: STREAM, polisId: polisOf(STREAM) },
        title: 'Поток JS-1',
        status: 'active',
        startDate: stream().view().startDate,
        breakdown: ZERO,
      },
    ]);
    expect(result.summary).toStrictEqual({ breakdown: ZERO });
  });

  it('записи чужих потоков (не из списка потоков ментора) не считаются', () => {
    const [row] = build(
      [stream()],
      [record(1, 'active'), record(2, 'active', { streamId: UNKNOWN_STREAM })],
    ).streams;

    expect(row?.breakdown?.total).toBe(1);
  });
});

describe('UserMentoringDqs.build — итоги summary', () => {
  it('потоков нет — пустой список и нет summary', () => {
    expect(build([], [])).toStrictEqual({ streams: [] });
    expect(build([], [record(1, 'active')])).toStrictEqual({ streams: [] });
  });

  it('breakdown итогов — сумма по участиям всех потоков', () => {
    const second = stream({ uuid: SECOND_STREAM });

    const result = build(
      [stream(), second],
      [
        record(1, 'advanced'),
        record(2, 'active'),
        record(1, 'active', { streamId: SECOND_STREAM }),
      ],
    );

    expect(result.summary).toStrictEqual({
      breakdown: {
        total: 3,
        studying: 2,
        left: 0,
        passed: 1,
        notMastered: 0,
        unfinished: 0,
        awaitingOutcome: 0,
        paused: 0,
      },
    });
  });

  it('summary.breakdown — сумма breakdown потоков: человек в двух потоках считается в каждом', () => {
    const second = stream({ uuid: SECOND_STREAM });

    const result = build(
      [stream(), second],
      [
        record(1, 'abandoned', left('voluntary')),
        record(2, 'active'),
        record(1, 'unfinished', { streamId: SECOND_STREAM }),
      ],
    );

    expect(result.summary?.breakdown).toEqual({
      total: 3,
      studying: 1,
      left: 1,
      passed: 0,
      notMastered: 0,
      unfinished: 1,
      awaitingOutcome: 0,
      paused: 0,
    });
  });
});
