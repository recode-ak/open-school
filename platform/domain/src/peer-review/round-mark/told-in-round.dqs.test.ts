import { describe, expect, it } from 'bun:test';
import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { ToldInRoundDqs } from './told-in-round.dqs';

// Закрытый круг глазами школы: о ком сказали и кто; слов в ответе нет.

type Round = OutputOf<typeof GetRoundUcDef>;
type Answer = NonNullable<Round['answers']>[number];

const [STREAM, SUBJECT, MENTOR, MATE] = [
  ...[testUuid(1), testUuid(2), testUuid(3), testUuid(4)],
] as [string, string, string, string];
const WORDS = 'Слова отзыва';

const answer = (
  personId: string,
  sheet: string,
  ...about: [part: string, personId: string][]
): Answer => ({
  ...{ askedId: testUuid(`ответ ${personId}`), personId, sheet },
  ...{ finishedAt: 5, answered: about.length > 0 },
  said: about.map(([part, whom]) => ({
    ...{ part, personId: whom, question: 'text' },
    said: { words: WORDS },
  })),
});
const round = (answers?: Answer[]): Round => ({
  ...{ roundId: testUuid(9), app: 'open-school', polisId: testUuid(10) },
  occasion: { kind: 'study-ended', key: SUBJECT, label: 'Повод' },
  refs: {
    ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
    ...{ subjectOutcome: 'completed_passed', moduleOutcome: 'advanced' },
  },
  ...{ openedAt: 1, sheets: [], asked: 2, answered: 2 },
  ...(answers && { closed: { by: 'all', at: 6 }, answers }),
});
const about = {
  ...{ streamId: STREAM, subjectId: SUBJECT },
  subjectOutcome: 'completed_passed',
} as const;

describe('ToldInRoundDqs', () => {
  it('каждому, о ком сказали, — одна запись: кто сказал и кем ему приходится', () => {
    const told = new ToldInRoundDqs(
      round([
        answer(MENTOR, 'mentor', ['student', SUBJECT]),
        answer(SUBJECT, 'student', ['mentor', MENTOR], ['classmates', MATE]),
      ]),
    ).told();

    expect(told).toEqual([
      {
        ...{ recipientId: SUBJECT, ...about },
        authors: [{ personId: MENTOR, relation: 'mentor' }],
      },
      {
        ...{ recipientId: MENTOR, ...about },
        authors: [{ personId: SUBJECT, relation: 'student' }],
      },
      {
        ...{ recipientId: MATE, ...about },
        authors: [{ personId: SUBJECT, relation: 'classmate' }],
      },
    ]);
    expect(JSON.stringify(told)).not.toContain(WORDS);
  });

  it('о человеке сказали двое — запись одна, авторов двое', () => {
    const told = new ToldInRoundDqs(
      round([
        answer(MENTOR, 'mentor', ['student', MATE]),
        answer(SUBJECT, 'student', ['classmates', MATE]),
      ]),
    ).told();

    expect(told).toMatchObject([
      {
        recipientId: MATE,
        authors: [
          { personId: MENTOR, relation: 'mentor' },
          { personId: SUBJECT, relation: 'classmate' },
        ],
      },
    ]);
  });

  it('промолчали все — говорить некому', () => {
    const silent = [answer(MENTOR, 'mentor'), answer(SUBJECT, 'student')];
    expect(new ToldInRoundDqs(round(silent)).told()).toEqual([]);
  });

  describe('кто остался без «Готово»', () => {
    const { finishedAt: _, ...unfinished } = answer(SUBJECT, 'student');
    const answers = [answer(MENTOR, 'mentor'), unfinished];
    const closedBy = (by: NonNullable<Round['closed']>['by']) =>
      new ToldInRoundDqs({ ...round(answers), closed: { by, at: 9 } }).missed();

    it('вышел срок — запись на него: чей ответ и когда закрылось', () => {
      expect(closedBy('expired')).toEqual([
        {
          ...{ askedId: unfinished.askedId, personId: SUBJECT, closedAt: 9 },
          ...{ streamId: STREAM, subjectId: SUBJECT },
        },
      ]);
    });

    it.each(['all', 'app'] as const)('закрыт не сроком (%s) — некому', (by) => {
      expect(closedBy(by)).toEqual([]);
    });
  });

  it('открытый круг ответов не отдаёт — он ещё не закрыт', () => {
    expect(new ToldInRoundDqs(round()).isClosed()).toBe(false);
    expect(new ToldInRoundDqs(round([])).isClosed()).toBe(true);
  });
});
