import { describe, expect, it } from 'bun:test';
import { StreamAr, type StreamState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, TempDir, testUuid } from 'dmg-core/testing';
import type { StreamRepo } from '../stream/stream.repo';
import { StreamRepoFake } from '../stream/stream.repo.fake';
import { StreamJsonRepo } from './stream.json-repo';

// Репозиторий потоков (`<dbDir>/streams/streams.json`): массив снимков.
// Контракт репозитория — набор `RepoContract` (D-128); выборки, зависящие от
// часов, спрашиваются на фиксированном `at`.

const SCHOOL_A = 'a0000000-0000-4000-8000-000000000001';
const SCHOOL_B = 'b0000000-0000-4000-8000-000000000002';
const MENTOR = '660e8400-e29b-41d4-a716-446655440002';
const OTHER_MENTOR = '880e8400-e29b-41d4-a716-446655440009';
const MODULE = '770e8400-e29b-41d4-a716-446655440003';
const STEP = '33333333-3333-4333-8333-333333333333';
const HANDLE = '-1001234567890:42';
const T0 = Date.UTC(2026, 5, 1, 10);
const START = Date.UTC(2026, 5, 1, 12);
const DAY = 24 * 60 * 60 * 1000;
/** Момент выборки тем: срок ближайшей — за секунду до него. */
const DUE_AT = T0 + 10_000;
/** Момент напоминания об удалении: до срока ближайшей — сутки. */
const ANNOUNCE_AT = T0 + 10 * DAY;
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const U5 = testUuid(5);
const U6 = testUuid(6);

const contentSnapshot: StreamState['contentSnapshot'] = [
  {
    projectId: '11111111-1111-4111-8111-111111111111',
    projectTitle: 'Введение',
    lessons: [
      {
        lessonId: '22222222-2222-4222-8222-222222222222',
        lessonTitle: 'Урок 1',
        stepIds: [STEP],
      },
    ],
  },
];

const row = (uuid: string, extra: Partial<StreamState> = {}): StreamState => ({
  uuid,
  schoolId: SCHOOL_A,
  title: 'Поток',
  description: 'Описание',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: START,
  status: 'enrollment',
  contentSnapshot,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

new RepoContract<StreamAr, StreamState, StreamRepo>({
  name: 'StreamJsonRepo',
  real: (path) => new StreamJsonRepo(path),
  fake: () => new StreamRepoFake(),
  sample: (uuid) =>
    expectOk(
      StreamAr.create(
        {
          uuid,
          schoolId: SCHOOL_A,
          number: 1,
          title: 'Поток',
          description: 'Описание',
          mentorId: MENTOR,
          moduleId: MODULE,
          startDate: START,
          contentSnapshot,
        },
        T0,
      ),
    ),
  restore: StreamAr.restore,
  queries: [
    {
      name: 'findByIds',
      rows: [row(U1), row(U2), row(U3)],
      ask: (repo) => repo.findByIds([U3, U1, testUuid(9)]),
      expect: [U1, U3],
      order: 'any',
    },
    {
      name: 'findByIds: пусто',
      rows: [row(U1)],
      ask: (repo) => repo.findByIds([]),
      expect: [],
    },
    {
      name: 'findTopicsDue',
      rows: [
        row(U1, {
          status: 'completed',
          topic: { handle: HANDLE, removeAt: DUE_AT - 1 },
        }),
        row(U2, {
          status: 'archived',
          topic: { handle: HANDLE, removeAt: DUE_AT },
        }),
        row(U3, {
          status: 'completed',
          topic: { handle: HANDLE, removeAt: DUE_AT + 1 },
        }),
        row(U4, { status: 'active', topic: { handle: HANDLE } }),
        row(U5, { status: 'completed' }),
        row(U6, { status: 'completed', topicRemovedAt: T0 }),
      ],
      ask: (repo) => repo.findTopicsDue(DUE_AT),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findTopicsDue: раньше срока',
      rows: [
        row(U1, { topic: { handle: HANDLE, removeAt: DUE_AT } }),
        row(U2, { topic: { handle: HANDLE } }),
      ],
      ask: (repo) => repo.findTopicsDue(T0),
      expect: [],
    },
    {
      name: 'findTopicsToAnnounce',
      rows: [
        row(U1, {
          status: 'completed',
          topic: { handle: HANDLE, removeAt: ANNOUNCE_AT + DAY },
        }),
        row(U2, {
          status: 'archived',
          topic: { handle: HANDLE, removeAt: ANNOUNCE_AT + 2 * DAY },
        }),
        row(U3, {
          status: 'completed',
          topic: { handle: HANDLE, removeAt: ANNOUNCE_AT + 2 * DAY + 1 },
        }),
        row(U4, {
          status: 'completed',
          topic: {
            handle: HANDLE,
            removeAt: ANNOUNCE_AT + DAY,
            announcedAt: ANNOUNCE_AT - 1,
          },
        }),
        row(U5, {
          status: 'completed',
          topic: { handle: HANDLE, removeAt: ANNOUNCE_AT },
        }),
        row(U6, { status: 'active', topic: { handle: HANDLE } }),
      ],
      ask: (repo) => repo.findTopicsToAnnounce(ANNOUNCE_AT),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findAll: schoolId',
      rows: [
        row(U1, { schoolId: SCHOOL_A }),
        row(U2, { schoolId: SCHOOL_A }),
        row(U3, { schoolId: SCHOOL_B }),
      ],
      ask: (repo) => repo.findAll({ schoolId: SCHOOL_A }),
      expect: [U1, U2],
    },
    {
      name: 'findAll: status',
      rows: [
        row(U1, { status: 'active' }),
        row(U2, { status: 'completed', mentorId: OTHER_MENTOR }),
        row(U3, { status: 'active', mentorId: OTHER_MENTOR }),
      ],
      ask: (repo) => repo.findAll({ status: 'active' }),
      expect: [U1, U3],
    },
    {
      name: 'findAll: mentorId',
      rows: [
        row(U1, { status: 'active' }),
        row(U2, { status: 'completed', mentorId: OTHER_MENTOR }),
        row(U3, { status: 'active', mentorId: OTHER_MENTOR }),
      ],
      ask: (repo) => repo.findAll({ mentorId: OTHER_MENTOR }),
      expect: [U2, U3],
    },
    {
      name: 'findAll: status и mentorId',
      rows: [
        row(U1, { status: 'active' }),
        row(U2, { status: 'completed', mentorId: OTHER_MENTOR }),
        row(U3, { status: 'active', mentorId: OTHER_MENTOR }),
      ],
      ask: (repo) => repo.findAll({ status: 'active', mentorId: OTHER_MENTOR }),
      expect: [U3],
    },
    {
      name: 'findAll: без фильтра',
      rows: [
        row(U1, { status: 'active' }),
        row(U2, { status: 'completed', mentorId: OTHER_MENTOR }),
        row(U3, { status: 'active', mentorId: OTHER_MENTOR }),
      ],
      ask: (repo) => repo.findAll({}),
      expect: [U1, U2, U3],
    },
  ],
}).describe();

describe('StreamJsonRepo.exclusive', () => {
  it('второй проход не начинается, пока первый не кончился; сбой очередь не держит', async () => {
    using tmp = TempDir.create('stream-json-repo-');
    const repo = new StreamJsonRepo(tmp.path);
    const first = Promise.withResolvers<void>();
    const order: string[] = [];

    const passes = Promise.allSettled([
      repo.exclusive(async () => {
        order.push('первый вошёл');
        await first.promise;
        order.push('первый вышел');
        throw new Error('сбой');
      }),
      repo.exclusive(async () => {
        order.push('второй вошёл');
      }),
    ]);
    await Bun.sleep(1);
    expect(order).toEqual(['первый вошёл']);
    first.resolve();
    await passes;

    expect(order).toEqual(['первый вошёл', 'первый вышел', 'второй вошёл']);
  });
});
