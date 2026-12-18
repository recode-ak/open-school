import { StudentAr, type StudentState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
import type { StudentRepo } from '../student/student.repo';
import { StudentRepoFake } from '../student/student.repo.fake';
import { StudentJsonRepo } from './student.json-repo';

// Репозиторий студентов (`<dbDir>/streams/students.json`): массив снимков.
// Контракт репозитория — набор `RepoContract` (D-128); выборки по статусам —
// вопросы Ar (`isInProgress`, `isGraduate`, `hasOpenSession`), фейк отвечает
// теми же вопросами.

const STREAM = '77777777-7777-4777-8777-777777777777';
const OTHER_STREAM = '88888888-8888-4888-8888-888888888888';
const THIRD_STREAM = '99999999-9999-4999-8999-999999999999';
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const MODULE = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
const STEP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
const T0 = Date.UTC(2026, 5, 1, 10);
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const U5 = testUuid(5);

const OPEN = { startedAt: T0, lastActionAt: T0, idleMinutes: 60 };
const CLOSED = { ...OPEN, endedAt: T0 + 60_000, closedBy: 'self' as const };

const row = (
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

new RepoContract<StudentAr, StudentState, StudentRepo>({
  name: 'StudentJsonRepo',
  real: (path) => new StudentJsonRepo(path),
  fake: () => new StudentRepoFake(),
  sample: (uuid) =>
    expectOk(
      StudentAr.create(
        {
          uuid,
          streamId: STREAM,
          userId: USER,
          moduleId: MODULE,
          firstStepId: STEP,
          entry: 'enrollment',
        },
        T0,
      ),
    ),
  restore: StudentAr.restore,
  queries: [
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
        row(U1, { status: 'active' }),
        row(U2, { status: 'enrolled' }),
        row(U3, { status: 'abandoned' }),
        row(U4, { status: 'advanced' }),
        row(U5, { status: 'not_advanced' }),
      ],
      ask: (repo) => repo.findStudying(),
      expect: [U1, U2],
    },
    {
      name: 'findStudying: только терминальные',
      rows: [row(U1, { status: 'advanced' }), row(U2, { status: 'abandoned' })],
      ask: (repo) => repo.findStudying(),
      expect: [],
    },
    {
      name: 'findRequested',
      rows: [
        row(U1, { status: 'requested' }),
        row(U2, { status: 'declined' }),
        row(U3, { status: 'active' }),
        row(U4, { status: 'enrolled' }),
        row(U5, { status: 'requested' }),
      ],
      ask: (repo) => repo.findRequested(),
      expect: [U1, U5],
    },
    {
      name: 'findReturnRequested',
      rows: [
        row(U1, {
          status: 'abandoned',
          returnRequest: { at: T0 + 2, leftAt: T0 },
        }),
        row(U2, {
          status: 'abandoned',
          returnRequest: {
            at: T0 + 2,
            leftAt: T0,
            declined: { at: T0 + 3, reason: 'Нет' },
          },
        }),
        row(U3, { status: 'abandoned' }),
        row(U4, { status: 'requested' }),
        row(U5, {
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
        row(U1, { status: 'advanced' }),
        row(U2, { status: 'not_advanced' }),
        row(U3, { status: 'enrolled' }),
        row(U4, { status: 'active' }),
        row(U5, { status: 'abandoned' }),
      ],
      ask: (repo) => repo.findGraduates(),
      expect: [U1, U2],
    },
    {
      name: 'findGraduates: нет завершённых',
      rows: [row(U1, { status: 'active' }), row(U2, { status: 'abandoned' })],
      ask: (repo) => repo.findGraduates(),
      expect: [],
    },
    {
      name: 'findWithOpenSession',
      rows: [
        row(U1, { status: 'active', studySessions: [CLOSED] }),
        row(U2, { status: 'active' }),
        row(U3, { status: 'active', studySessions: [CLOSED, OPEN] }),
        row(U4, { status: 'enrolled', studySessions: [OPEN] }),
        row(U5, { status: 'abandoned', studySessions: [OPEN] }),
      ],
      ask: (repo) => repo.findWithOpenSession(),
      expect: [U3, U4],
      order: 'any',
    },
  ],
}).describe();
