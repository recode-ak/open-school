import { describe, expect, it } from 'bun:test';
import {
  ExpiryHours,
  type FateMembers,
  RoundTerm,
} from '@o-scl/domain/peer-review';
import {
  type OpenRoundUcDef,
  PolisErrors,
} from '@o-scl/domain/questionnaires/contract';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  CoreErrors,
  type DomainError,
  type InputOf,
  ok,
  type Result,
} from 'dmg-core';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { polisOf, windowId } from '../peer-review.fixture';
import { RoundOpening } from './round-opening';

// Исходы открытия круга. Что в круге — тесты `ReviewRound`, живой ответ polis —
// тест сборки.

const [STREAM, SUBJECT, MENTOR] = [testUuid(1), testUuid(2), testUuid(3)];
const RECORD = testUuid(4);
const LEFT: StudyEnding = {
  kind: 'abandoned',
  ...{ streamId: STREAM, userId: SUBJECT, studentId: RECORD, who: 'self' },
};
const members = (
  status: 'abandoned' | 'active' = 'abandoned',
): FateMembers => ({
  mentorId: MENTOR,
  students: [
    {
      ...{ studentId: RECORD, userId: SUBJECT, status },
      ...{ neverStarted: false, inProgress: status === 'active' },
    },
  ],
});
const down = () => CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });

const local = (text: string) => Date.parse(`${text}+05:00`);
const SETTLED_AT = local('2026-12-26T22:30');

type Input = InputOf<typeof OpenRoundUcDef>;

const open = async (
  given: {
    readonly members?: Result<FateMembers | undefined, DomainError>;
    readonly answer?: Result<{ opened: boolean }, DomainError>;
  } = {},
) => {
  const asked: Input[] = [];
  const res = await new RoundOpening({
    members: async () => given.members ?? ok(members()),
    openRound: async (input) => {
      asked.push(input);
      return given.answer ?? ok({ opened: true });
    },
    polisOf,
    idsOf: (key) => ({
      roundId: windowId(key),
      askedId: (role) => testUuid(`${windowId(key)} ${role}`),
    }),
    term: new RoundTerm(new ExpiryHours(LocalZone.of('Asia/Almaty'))),
  }).open(LEFT, SETTLED_AT);
  return { res, asked };
};

describe('RoundOpening', () => {
  it('круг — в полисе потока, id круга и строк — из ключа, день учёбы — миг открытия, конец — днём', async () => {
    const { res, asked } = await open();

    expect(expectOk(res)).toBe('opened');
    const roundId = windowId({
      ...{ scopeId: STREAM, subjectId: SUBJECT, fateKind: 'left' },
    });
    expect(asked).toMatchObject([
      {
        ...{ roundId, polisId: polisOf(STREAM) },
        refs: { settledAt: String(SETTLED_AT) },
        expiresAt: local('2026-12-30T09:00'),
        asked: [
          { askedId: testUuid(`${roundId} mentor`), personId: MENTOR },
          { askedId: testUuid(`${roundId} student`), personId: SUBJECT },
        ],
      },
    ]);
  });

  it.each([
    ['круг уже есть', ok({ opened: false }), 'exists'],
    ['поток завершён', PolisErrors.CLOSED.err(), 'closed'],
  ] as const)('%s — %p', async (_name, answer, outcome) => {
    expect(expectOk((await open({ answer })).res)).toBe(outcome);
  });

  it.each([
    ['потока больше нет', undefined, 'no_stream'],
    ['ушедший уже вернулся', members('active'), 'returned'],
  ] as const)('%s — polis не спрашивают', async (_name, view, outcome) => {
    const { res, asked } = await open({ members: ok(view) });

    expect(expectOk(res)).toBe(outcome);
    expect(asked).toEqual([]);
  });

  it.each([
    ['состав потока', { members: down() }],
    ['polis', { answer: down() }],
  ] as const)('молчит %s — отказ наружу', async (_name, given) => {
    expectErr((await open(given)).res, 'SERVICE_UNAVAILABLE');
  });
});
