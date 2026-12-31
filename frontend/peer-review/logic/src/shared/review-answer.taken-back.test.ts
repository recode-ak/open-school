import { expect, test } from 'bun:test';
import { SUBJECT } from '../peer-review-campaigns.test-kit';
import { RoundsWorld } from '../peer-review-rounds.test-kit';
import { ReviewAnswer } from './review-answer';
import { day, past, roundOf } from './review-past.test-kit';

// Свой снятый отзыв. `getMyAnswer` не отличает его от ненаписанного — это видно
// только в закрытом круге.

const mine = () => {
  const world = new RoundsWorld();
  return world.mine(
    world.add({ role: 'mentor', finished: true, closed: 'all' }),
  );
};
const person = { personId: SUBJECT, part: 'student', role: 'student' } as const;

test('снят — с днём, а не «не написано»; записанным не считается', () => {
  const round = roundOf({ said: [], previous: [past('Старался', day(1))] });

  const answer = ReviewAnswer.of(mine(), round);

  expect(answer?.recipients).toEqual([{ ...person, takenBackAt: day(1) }]);
  expect(answer?.done).toBe(0);
});

test('не писал — без дня; круга нет под рукой — тоже', () => {
  const silent = roundOf({ said: [] });

  expect(ReviewAnswer.of(mine(), silent)?.recipients).toEqual([person]);
  expect(ReviewAnswer.of(mine())?.recipients).toEqual([person]);
});
