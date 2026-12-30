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

describe('UnfinishedInRoundDqs — кто ещё не нажал «Готово»', () => {
  it('не писал и не отправил — разные слова; закончившего нет', () => {
    const people = new UnfinishedInRoundDqs({
      ...{ refs, expiresAt: 7 },
      asked: [
        asked(SUBJECT, 'new'),
        asked(MENTOR, 'started'),
        asked(testUuid(4), 'finished'),
      ],
    }).people();

    const about = { streamId: STREAM, subjectId: SUBJECT, expiresAt: 7 };
    expect(people).toEqual([
      {
        ...{ askedId: testUuid(`ответ ${SUBJECT}`), personId: SUBJECT },
        ...{ progress: 'not_written', ...about },
      },
      {
        ...{ askedId: testUuid(`ответ ${MENTOR}`), personId: MENTOR },
        ...{ progress: 'not_sent', ...about },
      },
    ]);
  });
});
