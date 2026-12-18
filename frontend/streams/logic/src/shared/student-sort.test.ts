import { describe, expect, test } from 'bun:test';
import type {
  Standing,
  StreamProgressRow,
} from '@o-scl/domain/stream/contract';
import { StudentSort } from './student-sort';

// Сортировка строк списка студентов потока для сравнения. Строки приходят в
// порядке домена; «по состоянию» его и оставляет. Сортировка стабильна: равные
// остаются в порядке домена. Класс читает только положение, процент и
// активность строки и не меняет входной список.

const row = (
  key: string,
  standing: Standing,
  percent: number,
  lag: { hours?: number; hasActivity?: boolean } = {},
): StreamProgressRow => ({
  studentId: `record-${key}`,
  userId: `user-${key}`,
  standing,
  progress: { completed: percent, total: 100, percent },
  lag: {
    lagLevel: 'on_track',
    hoursSinceLastActivity: lag.hours ?? 0,
    inactiveDays: 0,
    hasActivity: lag.hasActivity ?? true,
  },
});

/** Ключи строк в порядке списка. */
const keysOf = (rows: readonly StreamProgressRow[]) =>
  rows.map((item) => item.studentId.replace('record-', ''));

describe('сортировка студентов потока', () => {
  test('«по состоянию» — порядок домена без изменений', () => {
    const rows = [
      row('a', 'on_track', 10),
      row('b', 'critical', 90),
      row('c', 'passed', 50),
    ];

    expect(keysOf(StudentSort.of(rows, 'standing'))).toEqual(['a', 'b', 'c']);
  });

  test('«по прогрессу» — процент по убыванию, равные в порядке домена', () => {
    const rows = [
      row('a', 'on_track', 30),
      row('b', 'on_track', 80),
      row('c', 'critical', 80),
      row('d', 'passed', 100),
      row('e', 'on_track', 0),
    ];

    expect(keysOf(StudentSort.of(rows, 'progress'))).toEqual([
      'd',
      'b',
      'c',
      'a',
      'e',
    ]);
  });

  test('«по прогрессу» — выбывшие и итоги сортируются вместе со всеми', () => {
    const rows = [row('a', 'on_track', 20), row('b', 'left', 70)];

    expect(keysOf(StudentSort.of(rows, 'progress'))).toEqual(['b', 'a']);
  });

  test('«по последнему занятию» — без активности первые, дальше давнее выше, равные в порядке домена', () => {
    const rows = [
      row('a', 'on_track', 1, { hours: 10 }),
      row('b', 'on_track', 1, { hasActivity: false }),
      row('c', 'lagging', 1, { hours: 100 }),
      row('d', 'on_track', 1, { hasActivity: false, hours: 500 }),
      row('e', 'critical', 1, { hours: 100 }),
    ];

    expect(keysOf(StudentSort.of(rows, 'activity'))).toEqual([
      'b',
      'd',
      'c',
      'e',
      'a',
    ]);
  });

  test('«по последнему занятию» — ждущий итога учится: сортируется среди учащихся', () => {
    const rows = [
      row('a', 'on_track', 1, { hours: 10 }),
      row('b', 'awaiting_outcome', 100, { hours: 200 }),
    ];

    expect(keysOf(StudentSort.of(rows, 'activity'))).toEqual(['b', 'a']);
  });

  test.each(['passed', 'not_mastered', 'unfinished', 'left'] as const)(
    '«по последнему занятию» — %s в конце, в порядке домена, как бы давно ни была активность',
    (standing) => {
      const rows = [
        row('a', standing, 1, { hours: 900 }),
        row('b', 'on_track', 1, { hours: 1 }),
        row('c', standing, 1, { hasActivity: false }),
      ];

      expect(keysOf(StudentSort.of(rows, 'activity'))).toEqual(['b', 'a', 'c']);
    },
  );

  test('входной список не меняется', () => {
    const rows = [row('a', 'on_track', 10), row('b', 'on_track', 90)];

    StudentSort.of(rows, 'progress');

    expect(keysOf(rows)).toEqual(['a', 'b']);
  });
});
