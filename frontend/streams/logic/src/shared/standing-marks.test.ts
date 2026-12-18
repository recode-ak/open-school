import { describe, expect, test } from 'bun:test';
import type { Standing } from '@o-scl/domain/stream/contract';
import { StandingMarks } from './standing-marks';

// Значок положения студента в списке потока и легенда к показанным значкам.
// Положение приходит из домена как есть, класс только подбирает значок и
// значки легенды; слова легенды — в представлении канала.

const ALL: readonly Standing[] = [
  'critical',
  'awaiting_outcome',
  'lagging',
  'on_track',
  'paused',
  'passed',
  'not_mastered',
  'unfinished',
  'left',
];

describe('StandingMarks — значок положения', () => {
  test.each([
    ['critical', '🛑'],
    ['awaiting_outcome', '⏳'],
    ['lagging', '⚠️'],
    ['on_track', '🏃'],
    ['paused', '⏸'],
    ['passed', '✅'],
    ['not_mastered', '🟡'],
    ['unfinished', '❌'],
    ['left', '🚫'],
  ] as const)('положение %s — значок %s', (standing, mark) => {
    expect(StandingMarks.mark(standing)).toBe(mark);
  });
});

describe('StandingMarks — значки легенды', () => {
  test('все положения — по одному значку в порядке таблицы', () => {
    expect(StandingMarks.legend(ALL)).toEqual(
      ALL.map((standing) => ({ mark: StandingMarks.mark(standing), standing })),
    );
  });

  test('только показанные положения, повторы не удваивают; порядок — как у таблицы, не как у показа', () => {
    expect(
      StandingMarks.legend(['on_track', 'on_track', 'critical', 'on_track']),
    ).toEqual([
      { mark: '🛑', standing: 'critical' },
      { mark: '🏃', standing: 'on_track' },
    ]);
  });
});

describe('StandingMarks — на паузе в легенде', () => {
  test('«⏸» — после «🏃», до итогов (SC-12: внимания не просит)', () => {
    expect(
      StandingMarks.legend(['passed', 'paused', 'on_track']).map(
        (item) => item.mark,
      ),
    ).toEqual(['🏃', '⏸', '✅']);
  });
});
