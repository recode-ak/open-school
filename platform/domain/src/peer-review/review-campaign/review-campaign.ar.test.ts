import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ReviewCampaignAr } from './review-campaign.ar';
import { ReviewCampaignEvents } from './review-campaign.events';
import type { ReviewCampaignState } from './review-campaign.state';

const UUIDS = {
  campaign: '11111111-1111-4111-8111-111111111111',
  scope: '22222222-2222-4222-8222-222222222222',
  subject: '77777777-7777-4777-8777-777777777777',
  alice: '33333333-3333-4333-8333-333333333333',
  bob: '44444444-4444-4444-8444-444444444444',
  mentor: '55555555-5555-4555-8555-555555555555',
  stranger: '29999999-9999-4999-8999-999999999999',
};
const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 8, 20, 10);
const T7 = Date.UTC(2026, 8, 27, 10);

const stored = (
  over: Partial<ReviewCampaignState> = {},
): ReviewCampaignState => ({
  uuid: UUIDS.campaign,
  context: 'stream_fate',
  scopeId: UUIDS.scope,
  subjectId: UUIDS.subject,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  expiresAt: T7,
  participants: [UUIDS.alice, UUIDS.bob],
  payload: { subjectOutcome: 'completed_passed', mentorId: UUIDS.mentor },
  ...over,
});

const ar = (over: Partial<ReviewCampaignState> = {}) =>
  ReviewCampaignAr.restore(stored(over));

const input = (over: Record<string, unknown> = {}) => ({
  uuid: UUIDS.campaign,
  scopeId: UUIDS.scope,
  subjectId: UUIDS.subject,
  mentorId: UUIDS.mentor,
  subjectOutcome: 'completed_passed' as const,
  participantIds: [UUIDS.alice, UUIDS.bob],
  ...over,
});

// Т3 Ф6 Д-5: снимок «как кончилась учёба» кладётся в payload и читается
// геттерами; без него (прежние окна) геттеры пусты.
describe('ReviewCampaignAr — как кончилась учёба', () => {
  it('create с moduleOutcome — в payload, геттер; leftBy нет', () => {
    const campaign = expectOk(
      ReviewCampaignAr.create(
        input({
          subjectOutcome: 'completed_not_passed',
          moduleOutcome: 'not_advanced',
        }),
        T0,
      ),
    );

    expect(campaign.snapshot().payload).toEqual({
      subjectOutcome: 'completed_not_passed',
      mentorId: UUIDS.mentor,
      moduleOutcome: 'not_advanced',
    });
    expect(campaign.moduleOutcome).toBe('not_advanced');
    expect(campaign.leftBy).toBeUndefined();
  });

  it('create с leftBy — в payload, геттер; moduleOutcome нет', () => {
    const campaign = expectOk(
      ReviewCampaignAr.create(
        input({
          subjectOutcome: 'dropped',
          participantIds: [],
          leftBy: 'stopped',
        }),
        T0,
      ),
    );

    expect(campaign.snapshot().payload).toEqual({
      subjectOutcome: 'dropped',
      mentorId: UUIDS.mentor,
      leftBy: 'stopped',
    });
    expect(campaign.leftBy).toBe('stopped');
    expect(campaign.moduleOutcome).toBeUndefined();
  });

  it('прежнее окно без полей — геттеры undefined, полей в payload нет', () => {
    const campaign = expectOk(ReviewCampaignAr.create(input(), T0));

    expect(campaign.snapshot().payload).toEqual({
      subjectOutcome: 'completed_passed',
      mentorId: UUIDS.mentor,
    });
    expect(ar().moduleOutcome).toBeUndefined();
    expect(ar().leftBy).toBeUndefined();
  });
});

describe('ReviewCampaignAr.create (бывш. ReviewCampaignFactory.createStudentCampaign)', () => {
  it('контекст stream_fate, скоуп, субъект, ментор, исход в payload; version 0', () => {
    const campaign = expectOk(ReviewCampaignAr.create(input(), T0));
    expect(campaign.snapshot()).toEqual({
      ...stored(),
      createdAt: T0,
      updatedAt: T0,
    });
  });

  it('expiresAt = at + 7 суток', () => {
    const campaign = expectOk(ReviewCampaignAr.create(input(), T0));
    expect(campaign.expiresAt).toBe(T0 + 7 * DAY);
  });

  it('участники: порядок сохранён; пустой список валиден (dropped/never_started)', () => {
    const empty = expectOk(
      ReviewCampaignAr.create(
        input({ subjectOutcome: 'dropped', participantIds: [] }),
        T0,
      ),
    );
    expect(empty.snapshot().participants).toEqual([]);
    expect(empty.snapshot().payload.subjectOutcome).toBe('dropped');
    const two = expectOk(ReviewCampaignAr.create(input(), T0));
    expect(two.snapshot().participants).toEqual([UUIDS.alice, UUIDS.bob]);
  });

  it('событие created из create: peer-review.review-campaign.created с полными данными для UI и концом окна', () => {
    const campaign = expectOk(ReviewCampaignAr.create(input(), T0));
    expect(campaign.pullEvents()).toEqual([
      ReviewCampaignEvents.created.make({
        campaignId: UUIDS.campaign,
        context: 'stream_fate',
        scopeId: UUIDS.scope,
        subjectId: UUIDS.subject,
        mentorId: UUIDS.mentor,
        subjectOutcome: 'completed_passed',
        expiresAt: T0 + 7 * 24 * 60 * 60 * 1000,
      }),
    ]);
  });

  it.each([
    [
      'субъект среди участников (не о себе)',
      { participantIds: [UUIDS.alice, UUIDS.subject] },
      { reason: 'subject' as const, userId: UUIDS.subject },
    ],
    [
      'ментор среди участников (ментор — в payload)',
      { participantIds: [UUIDS.mentor] },
      { reason: 'mentor' as const, userId: UUIDS.mentor },
    ],
    [
      'дубль среди участников',
      { participantIds: [UUIDS.alice, UUIDS.alice] },
      { reason: 'duplicate' as const, userId: UUIDS.alice },
    ],
  ])(
    'инвариант адресации: %s — Err с причиной, не исключение',
    (_label, over, payload) => {
      const error = expectErr(
        ReviewCampaignAr.create(input(over), T0),
        'REVIEW_CAMPAIGN_INVALID_PARTICIPANTS',
      );
      expect(error.payload).toEqual(payload);
    },
  );
});

describe('ReviewCampaignAr.restore', () => {
  it('участники нарушают инвариант адресации — исключение при restore', () => {
    expect(() => ar({ participants: [UUIDS.alice, UUIDS.alice] })).toThrow();
    expect(() => ar({ participants: [UUIDS.subject] })).toThrow();
    expect(() => ar({ participants: [UUIDS.mentor] })).toThrow();
  });
});

describe('ReviewCampaignAr: окно жизни', () => {
  it('до границы жива; за минуту до — жива', () => {
    expect(ar().isExpired(T0)).toBe(false);
    expect(ar().isExpired(T7 - 60_000)).toBe(false);
  });

  it('в момент границы окно закрыто (at >= expiresAt), после — тоже', () => {
    expect(ar().isExpired(T7)).toBe(true);
    expect(ar().isExpired(T7 + 60_000)).toBe(true);
  });

  it('daysLeft: в момент создания 7; через полдня 7 (вверх); <суток — 1; истёкшая — 0', () => {
    expect(ar().daysLeft(T0)).toBe(7);
    expect(ar().daysLeft(T0 + DAY / 2)).toBe(7);
    expect(ar().daysLeft(T7 - DAY / 2)).toBe(1);
    expect(ar().daysLeft(T7)).toBe(0);
    expect(ar().daysLeft(T7 + DAY)).toBe(0);
  });
});

describe('ReviewCampaignAr: роль автора и адресаты', () => {
  it('authorRoleOf: субъект, ментор; соученик и посторонний — не авторы', () => {
    const c = ar();
    expect(c.authorRoleOf(UUIDS.subject)).toBe('subject');
    expect(c.authorRoleOf(UUIDS.mentor)).toBe('mentor');
    expect(c.authorRoleOf(UUIDS.alice)).toBeUndefined();
    expect(c.authorRoleOf(UUIDS.stranger)).toBeUndefined();
  });

  it('targetIdsFor субъекта — соученики + ментор (порядок сохранён)', () => {
    expect(ar().targetIdsFor(UUIDS.subject)).toEqual([
      UUIDS.alice,
      UUIDS.bob,
      UUIDS.mentor,
    ]);
  });

  it('targetIdsFor ментора — единственный адресат субъект', () => {
    expect(ar().targetIdsFor(UUIDS.mentor)).toEqual([UUIDS.subject]);
  });

  it('соученик и посторонний не авторы окна — адресатов нет', () => {
    expect(ar().targetIdsFor(UUIDS.alice)).toEqual([]);
  });
});

describe('ReviewCampaignAr.isFor — ключ (скоуп, субъект, вид судьбы)', () => {
  it('isFor: пара и вид совпали — true; другой вид — false', () => {
    const campaign = ar(); // completed_passed
    expect(campaign.isFor(UUIDS.scope, UUIDS.subject, 'completed')).toBe(true);
    expect(campaign.isFor(UUIDS.scope, UUIDS.subject, 'left')).toBe(false);
  });

  it('isFor: другой скоуп или субъект — false при любом виде', () => {
    const campaign = ar();
    expect(campaign.isFor(UUIDS.stranger, UUIDS.subject, 'completed')).toBe(
      false,
    );
    expect(campaign.isFor(UUIDS.scope, UUIDS.stranger, 'completed')).toBe(
      false,
    );
  });
});

describe('ReviewCampaignAr.closeWindow — досрочное закрытие окна возвратом', () => {
  const LEFT = {
    participants: [],
    payload: { subjectOutcome: 'dropped', mentorId: UUIDS.mentor },
  } satisfies Partial<ReviewCampaignState>;
  const RETURN_AT = T0 + 2 * DAY;

  it('окно открыто — expiresAt = at, версия +1; createdAt, участники, payload и ключ не меняются; события нет', () => {
    const campaign = ar(LEFT);
    expectOk(campaign.closeWindow(RETURN_AT));

    expect(campaign.snapshot()).toEqual(
      stored({
        ...LEFT,
        expiresAt: RETURN_AT,
        updatedAt: RETURN_AT,
        version: 1,
      }),
    );
    expect(campaign.pullEvents()).toEqual([]);
  });

  it('ровно на границе (at = expiresAt) — окно уже закрыто, без изменений', () => {
    const campaign = ar(LEFT);
    expectOk(campaign.closeWindow(T7));
    expect(campaign.snapshot()).toEqual(stored(LEFT));
  });
});

describe('ReviewCampaignAr.missedBy — окно закрылось, отзыв не написан (В4-A)', () => {
  // Вопрос без изменения состояния: кому сообщение о закрытом окне решает
  // агрегат, окно не пишется (ревью Ф2, V1 — две реакции на одно окно).
  const AFTER = T7 + 5 * 60 * 60 * 1000;

  it.each([
    ['ментор не написал отзыв о подопечном', UUIDS.mentor, 0],
    ['субъект написал не всем', UUIDS.subject, 1],
  ])('%s — да, окно не меняется', (_, userId, written) => {
    const campaign = ar();

    expect(campaign.missedBy(userId, written, AFTER)).toBe(true);

    expect(campaign.pullEvents()).toEqual([]);
    expect(campaign.snapshot()).toEqual(stored());
  });

  it.each([
    ['написал всё', UUIDS.subject, 3, AFTER],
    ['не автор окна (соученик)', UUIDS.alice, 0, AFTER],
    ['окно ещё открыто', UUIDS.mentor, 0, T7 - 1],
  ])('%s — нет', (_, userId, written, at) => {
    expect(ar().missedBy(userId, written, at)).toBe(false);
  });
});

describe('ReviewCampaignAr.missOf — что не написано у автора окна', () => {
  it('ментор: роль, поток, подопечный, закрытие окна, написано из адресатов', () => {
    expect(ar().missOf(UUIDS.mentor, 0)).toEqual({
      role: 'mentor',
      streamId: UUIDS.scope,
      subjectId: UUIDS.subject,
      closedAt: T7,
      written: 0,
      total: 1,
    });
  });

  it('субъект — адресаты: соученики и ментор', () => {
    expect(ar().missOf(UUIDS.subject, 1)).toMatchObject({
      role: 'subject',
      written: 1,
      total: 3,
    });
  });

  it('не автор окна — нет', () => {
    expect(ar().missOf(UUIDS.alice, 0)).toBeUndefined();
  });
});
