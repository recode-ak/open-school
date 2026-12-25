import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { CourseOutcomesDqs } from './course-outcomes.dqs';
import { StreamAr } from './stream/stream.ar';
import { stored as storedStream } from './stream/stream.fixture';
import type { StreamState } from './stream/stream.state';
import { StudentAr } from './student/student.ar';
import { stored as storedStudent } from './student/student.fixture';
import type { StudentState } from './student/student.state';

// Чем кончилась учёба по курсу: законченные потоки его модулей, участие —
// запись. Инвариант каждого случая: сумма исходов равна «начали».

const moduleId = (n: number) => testUuid(n, '33333333');
const streamId = (n: number) => testUuid(n, '22222222');

const stream = (
  n: number,
  status: StreamState['status'] = 'completed',
  module = 1,
) =>
  StreamAr.restore(
    storedStream(status, { uuid: streamId(n), moduleId: moduleId(module) }),
  );

let counter = 0;
const student = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => {
  counter += 1;
  return StudentAr.restore(
    storedStudent(status, {
      uuid: testUuid(counter, 'aaaaaaaa'),
      userId: testUuid(counter, '99999999'),
      streamId: streamId(1),
      ...extra,
    }),
  );
};
const left = (cause?: 'voluntary' | 'inactivity' | 'by_mentor') =>
  student('abandoned', cause ? { abandonDetails: { who: 'self', cause } } : {});

const outcomes = (streams: StreamAr[], students: StudentAr[]) => {
  const result = new CourseOutcomesDqs([moduleId(1), moduleId(2)], streams);
  const counted = result.outcomes(students);
  const { started, passed, notMastered, unfinished, noOutcome } = counted;
  expect(
    passed + notMastered + unfinished + noOutcome + counted.left.total,
  ).toBe(started);
  expect(
    counted.left.voluntary + counted.left.stopped + counted.left.unknown,
  ).toBe(counted.left.total);
  return counted;
};

const ZERO = {
  started: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  noOutcome: 0,
  left: { total: 0, voluntary: 0, stopped: 0, unknown: 0 },
};

describe('CourseOutcomesDqs — исходы', () => {
  it('каждый исход и вид ухода — в своём числе', () => {
    expect(
      outcomes(
        [stream(1)],
        [
          student('advanced'),
          student('advanced'),
          student('not_advanced'),
          student('unfinished'),
          left('voluntary'),
          left('inactivity'),
          left('by_mentor'),
          left(),
        ],
      ),
    ).toEqual({
      started: 8,
      passed: 2,
      notMastered: 1,
      unfinished: 1,
      noOutcome: 0,
      left: { total: 4, voluntary: 1, stopped: 2, unknown: 1 },
    });
  });

  it('участник без итога в законченном потоке — «без итога», а не «не пройден»', () => {
    expect(
      outcomes([stream(1)], [student('active'), student('enrolled')]),
    ).toEqual({ ...ZERO, started: 2, noOutcome: 2 });
  });

  it('заявка и отклонённая заявка не посчитаны', () => {
    expect(
      outcomes([stream(1)], [student('requested'), student('declined')]),
    ).toEqual(ZERO);
  });

  it('человек в двух потоках посчитан дважды', () => {
    const userId = testUuid('person');
    expect(
      outcomes(
        [stream(1), stream(2, 'completed', 2)],
        [
          student('not_advanced', { userId }),
          student('advanced', { userId, streamId: streamId(2) }),
        ],
      ),
    ).toEqual({ ...ZERO, started: 2, passed: 1, notMastered: 1 });
  });
});

describe('CourseOutcomesDqs — законченные потоки курса', () => {
  const streams = [
    stream(1, 'completed'),
    stream(2, 'archived', 2),
    stream(3, 'active'),
    stream(4, 'enrollment'),
    stream(5, 'completed', 3),
  ];

  it('завершённые и архивные потоки модулей курса; живой, набор и чужой модуль — нет', () => {
    expect(
      new CourseOutcomesDqs([moduleId(1), moduleId(2)], streams).streamIds(),
    ).toEqual([streamId(1), streamId(2)]);
  });

  it('записи других потоков не посчитаны, даже если переданы', () => {
    const passedIn = (n: number) =>
      student('advanced', { streamId: streamId(n) });
    expect(outcomes(streams, [1, 2, 3, 4, 5].map(passedIn))).toEqual({
      ...ZERO,
      started: 2,
      passed: 2,
    });
  });

  it('потоков нет — нули', () => {
    expect(outcomes([], [])).toEqual(ZERO);
  });
});
