import { describe, expect, it } from 'bun:test';
import type { SchoolRole } from '@o-scl/domain/member/contract';
import { GroupOutsidersDqs } from './group-outsiders.dqs';
import { GroupParticipantAr } from './group-participant/group-participant.ar';
import {
  approvedBy,
  KEPT,
  LISTED,
  OTHER_USER,
  PARTICIPANT,
  stored,
  T0,
  USER,
} from './group-participant/group-participant.fixture';
import type { GroupParticipantState } from './group-participant/group-participant.state';
import { StudentAr } from './student/student.ar';
import { stored as studentStored } from './student/student.fixture';
import type { StudentState } from './student/student.state';

// Список «Участники без основания»: из кандидатов — участников с
// записью о входе в обход — остаются те, кто сейчас в списке и у кого нет
// ни одного основания (`GroupBasesDqs`, ветки оснований — в его тесте).
// Исключённых и вышедших нет в списке; принятый или оставленный
// организатором — основание, его тоже нет. Порядок — по `since` (раньше вошёл — выше); при равенстве — как
// пришли кандидаты.

const SECOND = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const THIRD = 'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1';

type Facts = {
  readonly schoolRoles: readonly SchoolRole[];
  readonly removedTopicStreamIds: ReadonlySet<string>;
};

const NO_FACTS: Facts = {
  schoolRoles: [],
  removedTopicStreamIds: new Set(),
};

type Candidate = {
  readonly participant: GroupParticipantAr;
  readonly records: readonly StudentAr[];
  readonly facts: Facts;
};

const candidate = (
  extra: Partial<GroupParticipantState>,
  records: readonly StudentAr[] = [],
  facts: Facts = NO_FACTS,
): Candidate => ({
  participant: GroupParticipantAr.restore(stored(extra)),
  records,
  facts,
});

const recordOf = (status: StudentState['status'], extra = {}) =>
  StudentAr.restore(studentStored(status, extra));

describe('GroupOutsidersDqs', () => {
  it('вошёл в обход, основания нет: в списке — participantId, userId, since', () => {
    const dqs = new GroupOutsidersDqs([candidate({ outsider: LISTED })]);

    expect(dqs.outsiders()).toEqual([
      { participantId: PARTICIPANT, userId: USER, since: T0 },
    ]);
  });

  it('у вошедшего появилось основание, у соседа нет: с основанием не виден, без — виден', () => {
    const dqs = new GroupOutsidersDqs([
      candidate({ outsider: LISTED }, [recordOf('active')]),
      candidate({ uuid: SECOND, userId: OTHER_USER, outsider: LISTED }),
    ]);

    expect(dqs.outsiders()).toEqual([
      { participantId: SECOND, userId: OTHER_USER, since: T0 },
    ]);
  });

  it('принятый организатором — основание: не виден, хотя вход в обход записан', () => {
    const dqs = new GroupOutsidersDqs([
      candidate({ outsider: LISTED, request: approvedBy('organizer') }),
    ]);

    expect(dqs.outsiders()).toEqual([]);
  });

  it('оставленный организатором не виден: о нём больше не спрашивают', () => {
    const dqs = new GroupOutsidersDqs([candidate({ outsider: KEPT })]);

    expect(dqs.outsiders()).toEqual([]);
  });

  it('порядок — по since, а не по порядку кандидатов; при равных since — как пришли', () => {
    const dqs = new GroupOutsidersDqs([
      candidate({ uuid: THIRD, outsider: { since: T0 + 2 } }),
      candidate({ uuid: SECOND, outsider: { since: T0 } }),
      candidate({ outsider: { since: T0 } }),
    ]);

    expect(dqs.outsiders().map((one) => one.participantId)).toEqual([
      SECOND,
      PARTICIPANT,
      THIRD,
    ]);
  });
});
