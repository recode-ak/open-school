import type { FateMembers } from '@o-scl/domain/peer-review';
import type {
  GetRoundUcDef,
  ListRoundProgressUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, type OutputOf } from 'dmg-core';
import type { JobRun } from 'dmg-core/app';
import { testTrace, testUuid } from 'dmg-core/testing';

/** Полдень и половина двенадцатого ночи по школе (Алматы). */
export const NOON = Date.UTC(2026, 11, 30, 7);
export const NIGHT = Date.UTC(2026, 11, 30, 18, 30);

export const [ROUND, STREAM, SUBJECT, MENTOR] = [
  ...[testUuid('круг'), testUuid('поток')],
  ...[testUuid('студент'), testUuid('ментор')],
] as [string, string, string, string];

type Round = OutputOf<typeof GetRoundUcDef>;
type Progress = OutputOf<typeof ListRoundProgressUcDef>['items'][number];

const ABOUT = {
  ...{ roundId: ROUND, polisId: testUuid('полис') },
  occasion: { kind: 'study-ended', key: SUBJECT, label: 'Учёба закончена' },
  refs: {
    ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
    subjectOutcome: 'completed_passed',
  },
  openedAt: 1,
};
const LEFT = { kind: 'study-left', key: SUBJECT, label: 'Уход из потока' };

/** Закрытый круг: ментор сказал о студенте. */
export const closedRound = (over: Partial<Round> = {}): Round => ({
  ...{ ...ABOUT, app: 'open-school' },
  ...{ sheets: [], asked: 1, answered: 1 },
  closed: { by: 'all', at: 2 },
  answers: [
    {
      ...{ askedId: testUuid(6), personId: MENTOR, sheet: 'mentor' },
      ...{ finishedAt: 2, answered: true },
      said: [
        {
          ...{ part: 'student', personId: SUBJECT, question: 'text' },
          said: { words: 'Молодец' },
        },
      ],
    },
  ],
  ...over,
});

/** Открытый круг: ментор начал, студент — нет. */
export const openRound = (over: Partial<Progress> = {}): Progress => ({
  ...ABOUT,
  asked: [
    {
      ...{ askedId: testUuid(6), personId: MENTOR, state: 'started' },
      ...{ lastSavedAt: 2, left: 1 },
    },
    { askedId: testUuid(7), personId: SUBJECT, state: 'new', left: 2 },
  ],
  ...over,
});

/** Открытый круг об ушедшем. */
export const leftRound = (over: Partial<Progress> = {}): Progress =>
  openRound({ occasion: LEFT, ...over });

/** Запись студента `SUBJECT` в потоке. */
export const RECORD = testUuid('запись');

/** Состав потока из одного студента: как у него сейчас дела. */
export const membersOf = (status: FateMembers['students'][number]['status']) =>
  streamMembersOf({
    mentorId: MENTOR,
    students: [
      {
        ...{ studentId: RECORD, userId: SUBJECT, status },
        ...{ neverStarted: false, inProgress: status === 'active' },
      },
    ],
  });

/** polis молчит. */
export const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'questionnaires' });

/** Событие потока, как его приносит шина. */
export const delivered = <E extends object>(event: E) => ({
  ...event,
  eventId: crypto.randomUUID(),
  ...{ occurredAt: NOON, aggregateId: RECORD, correlationId: 'c-1' },
  cause: { kind: 'request' as const, requestId: 'r-1' },
});

/** Прогон задания для класса, который зовут из него: только счёт. */
export const jobRun = (): JobRun => ({
  trace: testTrace(),
  forEach: async (items, step) => {
    let failed = 0;
    for (const item of items) {
      if (!(await step(item, undefined as never)).ok) failed++;
    }
    return { processed: items.length - failed, failed };
  },
});
