import { describe, expect, test } from 'bun:test';
import type { ReviewCampaignState } from '@o-scl/domain/peer-review';
import { ReviewCampaignAr } from '@o-scl/domain/peer-review';
import { VersionConflict } from 'dmg-core/app';
import { expectOk, RepoContract, testUuid, useTempDir } from 'dmg-core/testing';
import type { ReviewCampaignRepo } from '../review-campaign/review-campaign.repo';
import { ReviewCampaignRepoFake } from '../review-campaign/review-campaign.repo.fake';
import { ReviewCampaignJsonRepo } from './review-campaign.json-repo';

const SCOPE = '11111111-1111-4111-8111-111111111111';
const SCOPE2 = '11111111-1111-4111-8111-111111111112';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '24444444-4444-4444-8444-444444444444';
const CAROL = '25555555-5555-4555-8555-555555555555';
const MENTOR = '33333333-3333-4333-8333-333333333333';
const T0 = Date.UTC(2026, 8, 20, 10);
const DAY = 24 * 60 * 60 * 1000;
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const ABSENT = testUuid(9);

type Outcome = ReviewCampaignState['payload']['subjectOutcome'];

const newCampaign = (
  uuid: string,
  subjectId: string,
  subjectOutcome: Outcome,
) =>
  expectOk(
    ReviewCampaignAr.create(
      {
        uuid,
        scopeId: SCOPE,
        subjectId,
        mentorId: MENTOR,
        subjectOutcome,
        participantIds: [],
      },
      T0,
    ),
  );

/**
 * Новый агрегат контракта: субъект — uuid агрегата, иначе ключ (скоуп,
 * субъект, вид) у двух агрегатов одного файла совпадает и `write` его отвергает.
 */
const sample = (uuid: string) => newCampaign(uuid, uuid, 'completed_passed');

const row = (
  uuid: string,
  over: Partial<ReviewCampaignState> = {},
): ReviewCampaignState => ({
  uuid,
  context: 'stream_fate',
  scopeId: SCOPE,
  subjectId: ALICE,
  expiresAt: T0 + 7 * DAY,
  participants: [],
  payload: { subjectOutcome: 'completed_passed', mentorId: MENTOR },
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...over,
});

const fate = (subjectOutcome: Outcome) => ({
  payload: { subjectOutcome, mentorId: MENTOR },
});

new RepoContract<ReviewCampaignAr, ReviewCampaignState, ReviewCampaignRepo>({
  name: 'ReviewCampaignJsonRepo',
  real: (path) => new ReviewCampaignJsonRepo(path),
  fake: () => new ReviewCampaignRepoFake(),
  sample,
  restore: ReviewCampaignAr.restore,
  queries: [
    {
      name: 'findByIds',
      rows: [
        row(U1),
        row(U2, { subjectId: BOB }),
        row(U3, { scopeId: SCOPE2 }),
      ],
      ask: (repo) => repo.findByIds([U2, ABSENT, U1]),
      expect: [U2, U1],
      order: 'listed',
    },
    {
      name: 'findBySubject',
      rows: [
        row(U1),
        row(U2, { subjectId: BOB }),
        row(U3, { scopeId: SCOPE2 }),
      ],
      ask: async (repo) => {
        const ar = await repo.findBySubject(SCOPE, ALICE);
        return ar ? [ar] : [];
      },
      expect: [U1],
    },
    {
      name: 'findByFate: left',
      rows: [
        row(U1, fate('dropped')),
        row(U2, fate('completed_passed')),
        row(U3, {
          scopeId: SCOPE2,
          payload: { subjectOutcome: 'never_started', mentorId: MENTOR },
        }),
        row(U4, {
          subjectId: BOB,
          payload: { subjectOutcome: 'never_started', mentorId: MENTOR },
        }),
      ],
      ask: async (repo) => {
        const ar = await repo.findByFate(SCOPE, ALICE, 'left');
        return ar ? [ar] : [];
      },
      expect: [U1],
    },
    {
      name: 'findByFate: completed',
      rows: [row(U1, fate('dropped')), row(U2, fate('completed_not_passed'))],
      ask: async (repo) => {
        const ar = await repo.findByFate(SCOPE, ALICE, 'completed');
        return ar ? [ar] : [];
      },
      expect: [U2],
    },
    {
      name: 'findActiveBySubject',
      rows: [
        row(U1, { expiresAt: T0 + 1 }),
        row(U2, { expiresAt: T0 }),
        row(U3, { subjectId: BOB }),
        row(U4, {
          subjectId: BOB,
          payload: { subjectOutcome: 'dropped', mentorId: ALICE },
        }),
      ],
      ask: (repo) => repo.findActiveBySubject(ALICE, T0),
      expect: [U1],
    },
    {
      name: 'findActiveByMentor',
      rows: [
        row(U1),
        row(U2, { expiresAt: T0 }),
        row(U3, { payload: { subjectOutcome: 'dropped', mentorId: CAROL } }),
        row(U4, {
          subjectId: MENTOR,
          payload: { subjectOutcome: 'dropped', mentorId: CAROL },
        }),
      ],
      ask: (repo) => repo.findActiveByMentor(MENTOR, T0),
      expect: [U1],
    },
    // Т3 Ф6 П-9: окна, закрывающиеся позже `since` (строго), — живые и
    // истёкшие за окно сверки; каждое по разу, роль пользователя не важна.
    {
      name: 'findExpiringAfter',
      rows: [
        row(U1, { expiresAt: T0 - 1 }),
        row(U2, { expiresAt: T0 }),
        row(U3, { expiresAt: T0 + 1, subjectId: BOB }),
        row(U4, {
          expiresAt: T0 + 7 * DAY,
          scopeId: SCOPE2,
          payload: { subjectOutcome: 'dropped', mentorId: CAROL },
        }),
      ],
      ask: (repo) => repo.findExpiringAfter(T0),
      expect: [U3, U4],
    },
  ],
}).describe();

// Своё поведение `ReviewCampaignJsonRepo`: ключ (скоуп, субъект, вид) проверяет
// `write`, набор знает только занятый uuid (С-2).
describe('ReviewCampaignJsonRepo — ключ (скоуп, субъект, вид) на записи', () => {
  const dir = useTempDir('review-campaign-key-');
  const path = () => dir().file('campaigns.json');

  test('дубль ключа с другим uuid — VersionConflict, файл не изменён', async () => {
    const repo = new ReviewCampaignJsonRepo(path());
    await repo.save(newCampaign(U1, ALICE, 'dropped'));
    const before = await Bun.file(path()).text();

    await expect(
      repo.save(newCampaign(U2, ALICE, 'dropped')),
    ).rejects.toBeInstanceOf(VersionConflict);
    await expect(
      repo.save(newCampaign(U3, ALICE, 'never_started')),
    ).rejects.toBeInstanceOf(VersionConflict);

    expect(await Bun.file(path()).text()).toBe(before);
  });

  test('кампании пары разных видов — обе сохранены', async () => {
    const repo = new ReviewCampaignJsonRepo(path());
    await repo.save(newCampaign(U1, ALICE, 'dropped'));
    await repo.save(newCampaign(U2, ALICE, 'completed_passed'));

    const rows = (await Bun.file(path()).json()) as ReviewCampaignState[];
    expect(rows.map((r) => r.uuid).toSorted()).toEqual([U1, U2].toSorted());
  });
});
