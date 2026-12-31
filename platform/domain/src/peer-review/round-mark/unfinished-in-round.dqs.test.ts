import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { UnfinishedInRoundDqs } from './unfinished-in-round.dqs';

const [STREAM, SUBJECT, MENTOR] = [testUuid(1), testUuid(2), testUuid(3)];
const asked = (personId: string, state: 'new' | 'started' | 'finished') => ({
  ...{ askedId: testUuid(`ответ ${personId}`), personId, state },
});
const refs = {
  ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
  subjectOutcome: 'dropped',
};

describe('UnfinishedInRoundDqs — чьего отзыва ещё нет', () => {
  it('не писал или его отзыв не дошёл до конца; закончившего нет', () => {
    const people = new UnfinishedInRoundDqs({
      ...{ refs, expiresAt: 7 },
      asked: [
        asked(SUBJECT, 'new'),
        asked(MENTOR, 'started'),
        asked(testUuid(4), 'finished'),
      ],
    }).people();

    expect(people).toEqual(
      [SUBJECT, MENTOR].map((personId) => ({
        ...{ askedId: testUuid(`ответ ${personId}`), personId },
        ...{ streamId: STREAM, subjectId: SUBJECT, expiresAt: 7 },
      })),
    );
  });
});
