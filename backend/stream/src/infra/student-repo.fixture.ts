import type { StudentState } from '@o-scl/domain/stream';
import { type RepoQuery, testUuid } from 'dmg-core/testing';
import type { StudentRepo } from '../student/student.repo';

// Записи и выборки порта `StudentRepo` — одни на все его репозитории: прежний
// файл, фейк и запись из двух половин.

export const STREAM = '77777777-7777-4777-8777-777777777777';
const OTHER_STREAM = '88888888-8888-4888-8888-888888888888';
const THIRD_STREAM = '99999999-9999-4999-8999-999999999999';
export const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const STEP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
export const T0 = Date.UTC(2026, 5, 1, 10);
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const U5 = testUuid(5);

const OPEN = { startedAt: T0, lastActionAt: T0, idleMinutes: 60 };
const CLOSED = { ...OPEN, endedAt: T0 + 60_000, closedBy: 'self' as const };

export const row = (
  uuid: string,
  extra: Partial<StudentState> = {},
): StudentState => ({
  uuid,
  streamId: STREAM,
  userId: USER,
  enrolledAt: T0,
  status: 'enrolled',
  currentStepId: STEP,
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

/** Запись своего человека: в потоке у человека она одна. */
const own = (uuid: string, extra: Partial<StudentState> = {}) =>
  row(uuid, { userId: uuid, ...extra });

/** Период, который кончился уходом в `at`. */
const leftAt = (at: number) =>
  ({ from: T0 - 1, came: 'self', gone: { at, by: 'self' } }) as const;

const BEGUN = {
  action: 'drop',
  at: T0 + 1,
  calledAt: T0 + 1,
  was: { status: 'active' },
} as const;

/** Вопросы порта и записи, которые на них отвечают. */
export const STUDENT_QUERIES: readonly RepoQuery<StudentState, StudentRepo>[] =
  [
    {
      name: 'findByStream',
      rows: [
        row(U1),
        row(U2, { streamId: OTHER_STREAM, userId: OTHER_USER }),
        row(U3, { userId: OTHER_USER }),
      ],
      ask: (repo) => repo.findByStream(STREAM),
      expect: [U1, U3],
    },
    {
      name: 'findByStreams',
      rows: [
        row(U1),
        row(U2, { streamId: OTHER_STREAM }),
        row(U3, { streamId: THIRD_STREAM }),
        row(U4, { userId: OTHER_USER }),
      ],
      ask: (repo) => repo.findByStreams([STREAM, OTHER_STREAM]),
      expect: [U1, U2, U4],
      order: 'any',
    },
    {
      name: 'findByUser',
      rows: [
        row(U1),
        row(U2, { streamId: OTHER_STREAM, userId: OTHER_USER }),
        row(U3, { userId: OTHER_USER }),
      ],
      ask: (repo) => repo.findByUser(OTHER_USER),
      expect: [U2, U3],
    },
    {
      name: 'findStudying',
      rows: [
        own(U1, { status: 'active' }),
        own(U2, { status: 'enrolled' }),
        own(U3, { status: 'abandoned' }),
        own(U4, { status: 'advanced' }),
        own(U5, { status: 'not_advanced' }),
      ],
      ask: (repo) => repo.findStudying(),
      expect: [U1, U2],
    },
    {
      name: 'findStudying: только терминальные',
      rows: [own(U1, { status: 'advanced' }), own(U2, { status: 'abandoned' })],
      ask: (repo) => repo.findStudying(),
      expect: [],
    },
    {
      name: 'findRequested',
      rows: [
        own(U1, { status: 'requested' }),
        own(U2, { status: 'declined' }),
        own(U3, { status: 'active' }),
        own(U4, { status: 'enrolled' }),
        own(U5, { status: 'requested' }),
      ],
      ask: (repo) => repo.findRequested(),
      expect: [U1, U5],
    },
    {
      name: 'findReturnRequested',
      rows: [
        own(U1, {
          status: 'abandoned',
          returnRequest: { at: T0 + 2, leftAt: T0 },
        }),
        own(U2, {
          status: 'abandoned',
          returnRequest: {
            at: T0 + 2,
            leftAt: T0,
            declined: { at: T0 + 3, reason: 'Нет' },
          },
        }),
        own(U3, { status: 'abandoned' }),
        own(U4, { status: 'requested' }),
        own(U5, {
          status: 'abandoned',
          returnRequest: {
            at: T0 + 4,
            leftAt: T0,
            declined: { at: T0 + 3, reason: 'Нет' },
          },
        }),
      ],
      ask: (repo) => repo.findReturnRequested(),
      expect: [U1, U5],
    },
    {
      name: 'findGraduates',
      rows: [
        own(U1, { status: 'advanced' }),
        own(U2, { status: 'not_advanced' }),
        own(U3, { status: 'enrolled' }),
        own(U4, { status: 'active' }),
        own(U5, { status: 'abandoned' }),
      ],
      ask: (repo) => repo.findGraduates(),
      expect: [U1, U2],
    },
    {
      name: 'findGraduates: нет завершённых',
      rows: [own(U1, { status: 'active' }), own(U2, { status: 'abandoned' })],
      ask: (repo) => repo.findGraduates(),
      expect: [],
    },
    {
      name: 'findEndedSince: кончившие позже момента — исходом или уходом',
      rows: [
        own(U1, { status: 'advanced', completedAt: T0 + 1 }),
        own(U2, { status: 'advanced', completedAt: T0 }),
        own(U3, { status: 'abandoned', stays: [leftAt(T0 + 1)] }),
        own(U4, { status: 'abandoned', stays: [leftAt(T0)] }),
        own(U5, { status: 'active', stays: [{ from: T0 + 1, came: 'self' }] }),
      ],
      ask: (repo) => repo.findEndedSince(T0),
      expect: [U1, U3],
    },
    {
      name: 'findEndedSince: исход без своего момента — не считается',
      rows: [
        own(U1, { status: 'advanced', updatedAt: T0 + 1 }),
        own(U2, {
          status: 'enrolled',
          stays: [leftAt(T0 + 1), { from: T0 + 2, came: 'self' }],
        }),
      ],
      ask: (repo) => repo.findEndedSince(T0),
      expect: [],
    },
    {
      name: 'findWithOpenSession',
      rows: [
        own(U1, { status: 'active', studySessions: [CLOSED] }),
        own(U2, { status: 'active' }),
        own(U3, { status: 'active', studySessions: [CLOSED, OPEN] }),
        own(U4, { status: 'enrolled', studySessions: [OPEN] }),
        own(U5, { status: 'abandoned', studySessions: [OPEN] }),
      ],
      ask: (repo) => repo.findWithOpenSession(),
      expect: [U3, U4],
      order: 'any',
    },
    {
      name: 'findBegun: своего потока, и новая, которой polis ещё не подтвердил',
      rows: [
        own(U4, { streamId: OTHER_STREAM, status: 'active', begun: BEGUN }),
        row(U1, { status: 'active', begun: BEGUN }),
        row(U2, { status: 'active' }),
        row(U3, { begun: { ...BEGUN, action: 'enroll', was: undefined } }),
      ],
      ask: (repo) => repo.findBegun(STREAM),
      expect: [U1, U3],
    },
    {
      name: 'marks: все записи, и неподтверждённая',
      rows: [
        row(U1),
        row(U2, { streamId: OTHER_STREAM }),
        row(U3, { begun: { ...BEGUN, action: 'enroll', was: undefined } }),
      ],
      ask: (repo) => repo.marks(),
      expect: [U1, U2, U3],
    },
    {
      name: 'marks: у начатой — время последнего вызова polis',
      rows: [row(U1, { status: 'active', begun: BEGUN }), row(U2)],
      ask: async (repo) =>
        (await repo.marks()).filter(({ calledAt }) => calledAt === T0 + 1),
      expect: [U1],
    },
    {
      name: 'неподтверждённая новая запись больше нигде не видна',
      rows: [
        row(U1),
        row(U3, { begun: { ...BEGUN, action: 'enroll', was: undefined } }),
      ],
      ask: async (repo) => [
        ...(await repo.findByStream(STREAM)),
        ...(await repo.findByStreams([STREAM])),
        ...(await repo.findByUser(USER)),
        ...(await repo.findStudying()),
        ...[await repo.findById(U3)].filter((it) => it !== undefined),
      ],
      expect: [U1, U1, U1, U1],
    },
  ];
