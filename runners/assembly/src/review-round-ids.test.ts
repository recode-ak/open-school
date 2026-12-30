import { describe, expect, test } from 'bun:test';
import { ReviewRoundIds } from './review-round-ids';

// id круга — адрес в данных: по нему школа узнаёт и прежние окна, и круги в
// polis. Образцы записаны с формулы, по которой окна уже лежат в файле школы.

const key = {
  scopeId: '11111111-1111-4111-8111-111111111111',
  subjectId: '77777777-7777-4777-8777-777777777777',
};
const ENDED = new ReviewRoundIds({ ...key, fateKind: 'completed' });
const LEFT = new ReviewRoundIds({ ...key, fateKind: 'left' });

describe('ReviewRoundIds', () => {
  test('id круга — тот же, что у прежнего окна', () => {
    expect([ENDED.roundId, LEFT.roundId]).toEqual([
      '4c420121-8c6b-8297-964e-0a1a664e21fc',
      '0a200566-f480-8cdd-80fb-d847f84ff732',
    ]);
  });

  test('id строки — свой у каждой роли и в каждом круге, записанный образец держится', () => {
    const ids = [ENDED, LEFT].flatMap((round) => [
      round.askedId('mentor'),
      round.askedId('student'),
    ]);

    expect(new Set(ids).size).toBe(4);
    expect(ids.slice(0, 2)).toEqual([
      '7f0e99af-a11e-8e02-973c-5ea8bd739967',
      '90d6adec-6143-8afc-8f2f-78bf433790d3',
    ]);
  });
});
