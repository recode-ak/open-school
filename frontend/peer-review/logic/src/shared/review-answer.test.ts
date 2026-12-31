import { describe, expect, test } from 'bun:test';
import {
  MENTOR,
  PEER_A,
  PEER_B,
  SUBJECT,
} from '../peer-review-people.test-kit';
import { CLOSES_AT, RoundsWorld } from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';
import { ReviewAnswer } from './review-answer';

const answerOf = (spec: RoundSpec = {}) => {
  const world = new RoundsWorld();
  return ReviewAnswer.of(world.mine(world.add(spec)));
};

describe('ReviewAnswer.status — что человек видит в окне', () => {
  test.each([
    ['open', {}],
    ['open', { said: { [MENTOR]: 'Спасибо за разборы' } }],
    ['finished', { finished: true }],
    ['finished', { finished: true, closed: 'all' }],
    ['finished', { finished: true, closed: 'app' }],
    ['closed', { closed: 'expired' }],
    ['returned', { closed: 'app' }],
  ] as const)('«%s» — %o', (status, spec) => {
    expect(answerOf(spec)?.status).toBe(status);
  });
});

describe('ReviewAnswer — кто и о ком', () => {
  test('студент: сначала ментор, затем соученики; записанное — при человеке', () => {
    const answer = answerOf({ said: { [PEER_A]: 'Помог с проектом' } });

    expect(answer?.recipients).toEqual([
      { personId: MENTOR, part: 'mentor', role: 'mentor' },
      {
        ...{ personId: PEER_A, part: 'classmates', role: 'student' },
        text: 'Помог с проектом',
      },
      { personId: PEER_B, part: 'classmates', role: 'student' },
    ]);
    expect(answer?.card).toEqual({
      ...{ context: 'stream_fate', myRole: 'subject' },
      ...{ subjectOutcome: 'completed_passed', closesAt: CLOSES_AT },
    });
  });

  test('ментор пишет о студенте; кто закончил учёбу — в карточке', () => {
    const answer = answerOf({ role: 'mentor', leftBy: 'stopped' });

    expect(answer?.recipients).toEqual([
      { personId: SUBJECT, part: 'student', role: 'student' },
    ]);
    expect(answer?.card).toMatchObject({ myRole: 'mentor', leftBy: 'stopped' });
  });
});

test('сначала — о менторе; дальше — следующий, о ком ещё не написано', () => {
  const answer = answerOf({ said: { [PEER_A]: 'Помог с проектом' } });

  expect(answer?.first?.personId).toBe(MENTOR);
  expect(answer?.nextAfter(MENTOR)?.personId).toBe(PEER_B);
  expect(answer?.nextAfter(PEER_B)).toBeUndefined();
  expect(answerOf({ role: 'mentor' })?.first?.personId).toBe(SUBJECT);
});

test.each([
  ['чужого приложения', { app: 'another' }],
  ['анкета курса', { occasion: { kind: 'course-wish' } }],
])('%s — не окно отзывов', (_, foreign) => {
  expect(answerOf({ foreign })).toBeUndefined();
});
