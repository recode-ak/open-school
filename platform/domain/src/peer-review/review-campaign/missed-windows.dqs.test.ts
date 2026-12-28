import { describe, expect, it } from 'bun:test';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import { DAY_MS } from './constants';
import { MissedWindowsDqs } from './missed-windows.dqs';
import { ReviewCampaignAr } from './review-campaign.ar';

const STREAM = testUuid('поток');
const OTHER_STREAM = testUuid('другой поток');
const ANNA = testUuid('анна');
const BORIS = testUuid('борис');
const T0 = Date.UTC(2026, 5, 1, 10);

const ref = (userId: string, streamId = STREAM) => ({
  studentId: testUuid(`${userId}:${streamId}`),
  userId,
  streamId,
});
const done = (userId: string, streamId?: string): StudyEnding => ({
  kind: 'completed',
  ...ref(userId, streamId),
  outcome: 'advanced',
});
const left = (userId: string): StudyEnding => ({
  kind: 'abandoned',
  ...ref(userId),
  who: 'self',
});
const window = (subjectOutcome: 'completed_passed' | 'dropped') =>
  ReviewCampaignAr.restore({
    uuid: testUuid(subjectOutcome),
    context: 'stream_fate',
    scopeId: STREAM,
    subjectId: ANNA,
    createdAt: T0,
    updatedAt: T0,
    version: 0,
    expiresAt: T0,
    participants: [],
    payload: { subjectOutcome, mentorId: testUuid('ментор') },
  });

describe('MissedWindowsDqs', () => {
  it('ищет не раньше срока окна: открытое вовремя уже закрылось бы', () => {
    expect(MissedWindowsDqs.since(T0)).toBe(T0 - 3 * DAY_MS);
  });

  it('окон нет — пропущены все', () => {
    const endings = [done(ANNA), left(BORIS)];

    expect(new MissedWindowsDqs([]).missed(endings)).toEqual(endings);
  });

  it('окно этого вида у этой пары было, хоть и закрылось, — не пропущено', () => {
    const missed = new MissedWindowsDqs([window('dropped')]);

    expect(missed.missed([left(ANNA), left(BORIS)])).toEqual([left(BORIS)]);
  });

  it('окно другого вида или другого потока не в счёт', () => {
    const missed = new MissedWindowsDqs([window('completed_passed')]);
    const endings = [done(ANNA), left(ANNA), done(ANNA, OTHER_STREAM)];

    expect(missed.missed(endings)).toEqual(endings.slice(1));
  });
});
