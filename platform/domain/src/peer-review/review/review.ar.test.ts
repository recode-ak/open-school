import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { ReviewAr } from './review.ar';
import { ReviewEvents } from './review.events';
import type { ReviewState } from './review.state';

// Перенос `a-root.test.ts`: время — аргументом `at`, uuid — на входе (без Date.now и crypto).

const U = {
  review: '11111111-1111-4111-8111-111111111111',
  scope: '22222222-2222-4222-8222-222222222222',
  campaign: '33333333-3333-4333-8333-333333333333',
  alice: '44444444-4444-4444-8444-444444444444',
  bob: '55555555-5555-4555-8555-555555555555',
  mentor: '66666666-6666-4666-8666-666666666666',
};
const AT = Date.UTC(2026, 8, 21, 9, 30, 45, 123);
const LATER = AT + 3_600_000;
const TEXT = 'Крепкий одногруппник, надёжный в команде.';

const input = (over: Record<string, unknown> = {}) => ({
  uuid: U.review,
  campaignId: U.campaign,
  scopeId: U.scope,
  authorId: U.alice,
  direction: 'student_student' as const,
  authorOutcome: 'completed_passed' as const,
  recipientId: U.bob,
  text: TEXT,
  ...over,
});

const stored = (over: Partial<ReviewState> = {}): ReviewState => ({
  uuid: U.review,
  scopeId: U.scope,
  campaignId: U.campaign,
  authorId: U.alice,
  direction: 'student_student',
  authorOutcome: 'completed_passed',
  recipientId: U.bob,
  text: TEXT,
  createdAt: AT,
  updatedAt: AT,
  version: 0,
  ...over,
});

describe('ReviewAr.create', () => {
  it('direction и снимок исхода автора сохраняются; version 0', () => {
    const ar = expectOk(ReviewAr.create(input(), AT));
    expect(ar.snapshot()).toEqual(stored());
  });

  it('автор-ментор — mentor_student, без исхода автора', () => {
    const ar = expectOk(
      ReviewAr.create(
        input({
          authorId: U.mentor,
          direction: 'mentor_student',
          authorOutcome: undefined,
        }),
        AT,
      ),
    );
    expect(ar.snapshot().direction).toBe('mentor_student');
    expect(ar.snapshot().authorOutcome).toBeUndefined();
  });

  it('событие created с полным payload', () => {
    const ar = expectOk(
      ReviewAr.create(
        input({
          authorId: U.mentor,
          direction: 'mentor_student',
          authorOutcome: undefined,
        }),
        AT,
      ),
    );
    expect(ar.pullEvents()).toEqual([
      ReviewEvents.created.make({
        reviewId: U.review,
        campaignId: U.campaign,
        scopeId: U.scope,
        authorId: U.mentor,
        recipientId: U.bob,
        direction: 'mentor_student',
      }),
    ]);
  });
});

describe('ReviewAr.overwrite', () => {
  it('Д-1. другой текст: заменяет текст и updatedAt; uuid, createdAt, направление, исход сохраняются; событие rewritten', () => {
    const ar = ReviewAr.restore(stored());
    const text = 'Дополненный отзыв: вырос в командной работе.';
    expectOk(ar.overwrite(text, LATER));
    expect(ar.snapshot()).toEqual(
      stored({ text, updatedAt: LATER, version: 1 }),
    );
    const before = stored();
    expect(ar.pullEvents()).toEqual([
      ReviewEvents.rewritten.make({
        reviewId: before.uuid,
        campaignId: before.campaignId,
        scopeId: before.scopeId,
        authorId: before.authorId,
        recipientId: before.recipientId,
        direction: before.direction,
      }),
    ]);
  });

  it('Д-1. тот же текст: состояние прежнее, события нет', () => {
    const ar = ReviewAr.restore(stored());
    expectOk(ar.overwrite(stored().text, LATER));
    expect(ar.snapshot()).toEqual(stored());
    expect(ar.pullEvents()).toEqual([]);
  });
});
