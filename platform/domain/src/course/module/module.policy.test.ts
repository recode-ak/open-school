import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { allowed } from 'dmg-core';
import { ModuleAr } from './module.ar';
import { AUTHOR, OTHER, stored } from './module.fixture';
import { ModulePolicy } from './module.policy';

// Перенос `policy.test.ts`: canRead (4), isAuthor (2), isModeratorOrAuthor (3),
// canReadProject (через viewFor, см. module.ar.test.ts) на `canSeeUnpublished`.
// canCreate / canEdit / canAddProject не переносятся (authoring удалён).
// Пересмотр неопубликованное видят только модератор и автор модуля; тело
// опубликованного шага — ещё и ментор школы и роль «Автор» (canReadStepBody).
// Откуда роль берётся — `open-school-subject.test.ts`.

const ctx = { module: ModuleAr.restore(stored('draft')) };

const { canSeeUnpublished } = ModulePolicy.rules;

describe('ModulePolicy.canSeeUnpublished', () => {
  it('модератор, не автор — allowed', () => {
    expect(
      canSeeUnpublished.evaluate(
        openSchoolSubject({ uuid: OTHER, moderator: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('автор модуля без роли AUTHOR — allowed', () => {
    expect(
      canSeeUnpublished.evaluate(openSchoolSubject({ uuid: AUTHOR }), ctx),
    ).toEqual(allowed);
  });

  it('ментор школы, не автор — denied (пересмотр)', () => {
    expect(
      canSeeUnpublished.evaluate(
        openSchoolSubject({ uuid: OTHER, school: ['MENTOR'] }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canSeeUnpublished' });
  });

  it('роль AUTHOR, но чужой модуль — denied', () => {
    expect(
      canSeeUnpublished.evaluate(
        openSchoolSubject({ uuid: OTHER, author: true }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canSeeUnpublished' });
  });
});

describe('ModulePolicy.canReadStepBody', () => {
  const { canReadStepBody } = ModulePolicy.rules;

  it('модератор, не автор — allowed', () => {
    expect(
      canReadStepBody.evaluate(
        openSchoolSubject({ uuid: OTHER, moderator: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('автор модуля без роли AUTHOR и менторства — allowed', () => {
    expect(
      canReadStepBody.evaluate(openSchoolSubject({ uuid: AUTHOR }), ctx),
    ).toEqual(allowed);
  });

  it('ментор школы по списку, не автор — allowed', () => {
    expect(
      canReadStepBody.evaluate(
        openSchoolSubject({ uuid: OTHER, school: ['MENTOR'] }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('организатор школы без менторства, не автор — denied', () => {
    expect(
      canReadStepBody.evaluate(
        openSchoolSubject({ uuid: OTHER, school: ['ORGANIZER'] }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canReadStepBody' });
  });

  it('роль AUTHOR, чужой модуль — allowed', () => {
    expect(
      canReadStepBody.evaluate(
        openSchoolSubject({ uuid: OTHER, author: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });
});
