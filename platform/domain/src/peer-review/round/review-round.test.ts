import { describe, expect, it } from 'bun:test';
import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { type FateMembers, StudentFateDqs } from '../review-campaign';
import { ReviewRound } from './review-round';

// Круг отзывов — вход `openRound`: повод, листы и кого о ком спросить. Каждый
// случай проходит схему договора: негодный вход polis отверг бы целиком.

const [ROUND, POLIS, STREAM] = [testUuid(1), testUuid(2), testUuid(3)];
const [SUBJECT, MENTOR] = [testUuid(4), testUuid(5)];
const [MATE, LEFT_MATE] = [testUuid(6), testUuid(7)];
const askedIds = { mentor: testUuid(8), student: testUuid(9) };
const about = { streamId: STREAM, userId: SUBJECT };
const SETTLED_AT = Date.UTC(2026, 11, 26, 17);

const student = (
  userId: string,
  status: FateMembers['students'][number]['status'],
) => ({
  studentId: testUuid(`запись ${userId}`),
  ...{ userId, status, neverStarted: false, inProgress: false },
});
const COMPLETED: StudyEnding = {
  kind: 'completed',
  ...{ ...about, studentId: testUuid('запись'), moduleId: testUuid('модуль') },
  outcome: 'not_advanced',
};
const ABANDONED: StudyEnding = {
  kind: 'abandoned',
  ...{ ...about, studentId: testUuid('запись'), who: 'self' },
};

const inputOf = (ending: StudyEnding, students: FateMembers['students']) => {
  const input = new ReviewRound({
    ...{ roundId: ROUND, askedIds, polisId: POLIS, mentorId: MENTOR },
    ...{ key: StudentFateDqs.keyOf(ending), settledAt: SETTLED_AT },
    fate: new StudentFateDqs({ mentorId: MENTOR, students }).of(ending),
  }).input();
  expect(v.safeParse(OpenRoundUcDef.input, input).issues).toBeUndefined();
  return input;
};

const question = (text: string) => ({ code: 'text', text, kind: 'words' });
const part = (code: string, text: string) => ({
  ...{ code, about: 'people' },
  questions: [question(text)],
});
const MENTOR_SHEET = {
  code: 'mentor',
  parts: [part('student', 'Отзыв о студенте')],
};
const ABOUT_MENTOR = part('mentor', 'Отзыв о менторе');
const people = (personId: string, code: string, label: string) => [
  { personId, as: { code, label } },
];

/** Задача спрошенного: слова и то, по чему её узнает школа. */
const task = (kind: string, role: keyof typeof askedIds, text: string) => ({
  ...{ kind, text },
  refs: {
    ...{ roundId: ROUND, askedId: askedIds[role] },
    ...{ streamId: STREAM, subjectId: SUBJECT },
  },
});

describe('ReviewRound', () => {
  it('закончил: ментор — о студенте, студент — о менторе и соучениках, кроме ушедшего', () => {
    const input = inputOf(COMPLETED, [
      student(SUBJECT, 'not_advanced'),
      student(MATE, 'active'),
      student(LEFT_MATE, 'abandoned'),
    ]);

    expect<unknown>(input).toEqual({
      ...{ roundId: ROUND, polisId: POLIS },
      occasion: {
        ...{ kind: 'study-ended', key: SUBJECT },
        label: 'Учёба закончена',
      },
      refs: {
        ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
        subjectOutcome: 'completed_not_passed',
        moduleOutcome: 'not_advanced',
        settledAt: String(SETTLED_AT),
      },
      sheets: [
        MENTOR_SHEET,
        {
          code: 'student',
          parts: [ABOUT_MENTOR, part('classmates', 'Отзыв о соученике')],
        },
      ],
      asked: [
        {
          ...{ askedId: askedIds.mentor, personId: MENTOR, sheet: 'mentor' },
          people: { student: people(SUBJECT, 'student', 'студент') },
          task: task(
            ...(['peer-review.ended', 'mentor'] as const),
            'Написать отзыв о студенте',
          ),
        },
        {
          ...{ askedId: askedIds.student, personId: SUBJECT, sheet: 'student' },
          people: {
            mentor: people(MENTOR, 'mentor', 'ментор'),
            classmates: people(MATE, 'classmate', 'соученик'),
          },
          task: task(
            ...(['peer-review.ended', 'student'] as const),
            'Написать отзывы после потока',
          ),
        },
      ],
    });
  });

  it('закончил один — части о соучениках нет', () => {
    const input = inputOf(COMPLETED, [student(SUBJECT, 'not_advanced')]);

    expect<unknown>(input.sheets).toEqual([
      MENTOR_SHEET,
      { code: 'student', parts: [ABOUT_MENTOR] },
    ]);
    expect(input.asked[1]?.people).toEqual({
      mentor: people(MENTOR, 'mentor', 'ментор'),
    });
  });

  it('ушёл: повод и вид задач свои, студент пишет только ментору', () => {
    const input = inputOf(ABANDONED, [
      student(SUBJECT, 'abandoned'),
      student(MATE, 'active'),
    ]);

    expect(input.occasion).toEqual({
      ...{ kind: 'study-left', key: SUBJECT, label: 'Уход из потока' },
    });
    expect(input.refs).toEqual({
      ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
      ...{ subjectOutcome: 'dropped', leftBy: 'self' },
      settledAt: String(SETTLED_AT),
    });
    expect(input.asked.map((each) => each.task.kind)).toEqual([
      'peer-review.left',
      'peer-review.left',
    ]);
    expect<unknown>(input.sheets).toEqual([
      MENTOR_SHEET,
      { code: 'student', parts: [ABOUT_MENTOR] },
    ]);
  });

  it('срок назван — polis закроет круг сам; не назван — срока у круга нет', () => {
    const about = {
      ...{ roundId: ROUND, askedIds, polisId: POLIS, mentorId: MENTOR },
      ...{ key: StudentFateDqs.keyOf(ABANDONED), settledAt: SETTLED_AT },
      fate: new StudentFateDqs({ mentorId: MENTOR, students: [] }).of(
        ABANDONED,
      ),
    };

    expect(new ReviewRound({ ...about, expiresAt: 5 }).input()).toEqual({
      ...new ReviewRound(about).input(),
      expiresAt: 5,
    });
    expect(new ReviewRound(about).input()).not.toHaveProperty('expiresAt');
  });
});
