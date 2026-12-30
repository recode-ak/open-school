import { describe, expect, it } from 'bun:test';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { StudentFateDqs } from '../review-campaign';
import { ReviewRound } from './review-round';
import { ReviewRoundRefs } from './review-round-refs';

// Обратное чтение того, что положил `ReviewRound`: polis хранит в `refs` только
// строки.

const [STREAM, SUBJECT, MENTOR] = [testUuid(1), testUuid(2), testUuid(3)];
const SETTLED_AT = Date.UTC(2026, 11, 26, 17);
const ENDING: StudyEnding = {
  ...{ kind: 'abandoned', who: 'self' },
  ...{ streamId: STREAM, userId: SUBJECT, studentId: testUuid(4) },
};

const { refs = {} } = new ReviewRound({
  ...{ roundId: testUuid(5), polisId: testUuid(6), mentorId: MENTOR },
  askedIds: { mentor: testUuid(7), student: testUuid(8) },
  key: StudentFateDqs.keyOf(ENDING),
  fate: new StudentFateDqs({ mentorId: MENTOR, students: [] }).of(ENDING),
  settledAt: SETTLED_AT,
}).input();
const ABOUT = {
  ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
  subjectOutcome: 'dropped',
  leftBy: 'self',
} as const;

describe('ReviewRoundRefs', () => {
  it('читает то, что положил круг; день окончания — снова числом', () => {
    expect(v.parse(ReviewRoundRefs, refs)).toEqual({
      ...ABOUT,
      settledAt: SETTLED_AT,
    });
  });

  it.each([...['', 'вчера', '2026-12-26', '-5', '1.5', '1e3'], '9'.repeat(20)])(
    'день «%s» не читается — его нет, остальное на месте',
    (settledAt) => {
      expect(v.parse(ReviewRoundRefs, { ...refs, settledAt })).toEqual(ABOUT);
    },
  );

  it.each([
    ['leftBy', 'сосед'],
    ['moduleOutcome', 'отлично'],
  ])(
    '«%s: %s» школе незнакомо — поля нет, остальное на месте',
    (key, value) => {
      const { leftBy: _, ...rest } = ABOUT;

      expect(
        v.parse(ReviewRoundRefs, {
          ...{ ...refs, leftBy: undefined, [key]: value },
        }),
      ).toEqual({ ...rest, settledAt: SETTLED_AT });
    },
  );

  it('дня в круге нет — остальное на месте', () => {
    const { settledAt: _, ...rest } = refs;

    expect(v.parse(ReviewRoundRefs, rest)).toEqual(ABOUT);
  });
});
