import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import type { GroupOutsiderCandidate } from './group-outsiders.types';
import { GroupParticipantAr } from './group-participant/group-participant.ar';
import {
  approvedBy,
  KEPT,
  LISTED,
  PARTICIPANT,
  stored,
  T0,
  USER,
} from './group-participant/group-participant.fixture';
import type { GroupParticipantState } from './group-participant/group-participant.state';
import { GroupParticipantTasks } from './group-participant-tasks';
import { StreamTaskRefs } from './stream-tasks.const';

// Кто без основания — `GroupOutsidersDqs`, его ветки в его тесте.

const POLIS = testUuid(900);
const ORGANIZERS = [testUuid(1), testUuid(2)];
const PENDING = { status: 'pending', requestedAt: T0 - 5 } as const;
const REQUEST = {
  kind: 'stream.groupJoinRequest',
  text: 'Разобрать заявку в группу студентов',
  since: T0 - 5,
};
const OUTSIDER = {
  kind: 'stream.groupOutsider',
  text: 'Решить, оставить ли участника в группе студентов',
  since: T0,
};

const waiting = (
  extra: Partial<GroupParticipantState>,
  over: Partial<GroupOutsiderCandidate> = {},
  organizerIds = ORGANIZERS,
) =>
  new GroupParticipantTasks(POLIS, organizerIds).waiting({
    participant: GroupParticipantAr.restore(stored(extra)),
    records: [],
    facts: { schoolRoles: [], removedTopicStreamIds: new Set() },
    ...over,
  });
/** Ожидаемое дело; `refs` — по схеме вида: ею их разбирает карточка. */
const task = (about: typeof REQUEST) => ({
  ...about,
  key: PARTICIPANT,
  refs: v.parse(
    about === REQUEST
      ? StreamTaskRefs.groupJoinRequest
      : StreamTaskRefs.groupOutsider,
    { participantId: PARTICIPANT, userId: USER },
  ),
  personIds: ORGANIZERS,
  polisId: POLIS,
});

describe('GroupParticipantTasks', () => {
  it('ждущая заявка и участник без основания — дела всех организаторов, в полисе школы, без имён', () => {
    expect(waiting({ request: PENDING, outsider: LISTED })).toEqual([
      task(REQUEST),
      task(OUTSIDER),
    ]);
  });

  it.each([
    ['ни заявки, ни входа', {}],
    ['заявка одобрена по основанию', { request: approvedBy('basis') }],
    ['участника оставили', { outsider: KEPT }],
    [
      'заявку вошедшего одобрил организатор — это и есть основание',
      { request: approvedBy('organizer'), outsider: LISTED },
    ],
  ])('%s — никого не ждут', (_, extra) => {
    expect(waiting(extra)).toEqual([]);
  });

  it('роль школы — основание: вошедший решения не ждёт, а поданная заявка ждёт', () => {
    const facts = {
      schoolRoles: ['MENTOR' as const],
      removedTopicStreamIds: new Set<string>(),
    };

    expect(waiting({ request: PENDING, outsider: LISTED }, { facts })).toEqual([
      task(REQUEST),
    ]);
  });

  it('организаторов нет — ждать некого', () => {
    expect(waiting({ request: PENDING, outsider: LISTED }, {}, [])).toEqual([]);
  });
});
