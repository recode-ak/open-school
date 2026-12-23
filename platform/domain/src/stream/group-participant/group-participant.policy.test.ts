import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { allowed } from 'dmg-core';
import { OTHER_USER, USER } from './group-participant.fixture';
import { GroupParticipantPolicy } from './group-participant.policy';

// Кто решает по заявкам и постороннему в группе студентов:
// организатор школы по списку сборки или администратор. Ментор школы, студент
// и гость — нет. Откуда роль берётся — `open-school-subject.test.ts`.

const { canDecide } = GroupParticipantPolicy.rules;

describe('GroupParticipantPolicy.canDecide', () => {
  it('организатор школы по списку — allowed', () => {
    expect(
      canDecide.evaluate(
        openSchoolSubject({ uuid: USER, school: ['ORGANIZER'] }),
        {},
      ),
    ).toEqual(allowed);
  });

  it('администратор — allowed, даже вне списка школы', () => {
    expect(
      canDecide.evaluate(
        openSchoolSubject({ uuid: OTHER_USER, admin: true }),
        {},
      ),
    ).toEqual(allowed);
  });

  it('ментор школы — denied', () => {
    expect(
      canDecide.evaluate(
        openSchoolSubject({ uuid: USER, school: ['MENTOR'] }),
        {},
      ).allowed,
    ).toBe(false);
  });
});
