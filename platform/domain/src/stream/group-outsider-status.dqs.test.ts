import { describe, expect, it } from 'bun:test';
import { GroupOutsiderStatusDqs } from './group-outsider-status.dqs';
import type { GroupOutsiderStatus } from './group-outsiders.types';
import { GroupParticipantAr } from './group-participant/group-participant.ar';
import {
  EXCLUDED,
  KEPT,
  LISTED,
  stored,
} from './group-participant/group-participant.fixture';
import type { GroupParticipantState } from './group-participant/group-participant.state';
import { StudentAr } from './student/student.ar';
import { stored as studentStored } from './student/student.fixture';

// Решение по одному участнику без основания — для карточки задачи и строки
// итога. «В списке ли» решает `GroupOutsidersDqs` (основания — его ветки), здесь —
// только порядок: исключён, оставлен, в списке, иначе «уже не ждёт».

const NO_FACTS = { schoolRoles: [], removedTopicStreamIds: new Set<string>() };

const statusOf = (
  extra: Partial<GroupParticipantState>,
  records: readonly StudentAr[] = [],
): GroupOutsiderStatus =>
  new GroupOutsiderStatusDqs({
    participant: GroupParticipantAr.restore(stored(extra)),
    records,
    facts: NO_FACTS,
  }).status();

const active = () => StudentAr.restore(studentStored('active'));

describe('GroupOutsiderStatusDqs', () => {
  it.each([
    ['исключён', { outsider: EXCLUDED }, [], 'excluded'],
    ['оставлен', { outsider: KEPT }, [], 'kept'],
    ['в списке без основания', { outsider: LISTED }, [], 'listed'],
    [
      'в списке, но есть живая запись студента',
      { outsider: LISTED },
      [active()],
      'gone',
    ],
    ['входа нет — вышел из группы', {}, [], 'gone'],
  ] as const)('%s', (_, extra, records, expected) => {
    expect(statusOf(extra, records)).toBe(expected);
  });
});
