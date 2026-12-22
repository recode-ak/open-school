import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { QuestionnaireAr } from './questionnaire.ar';
import {
  ADMIN_USER,
  OTHER_USER,
  RESPONDENT,
  stored,
} from './questionnaire.fixture';
import { QuestionnairePolicy } from './questionnaire.policy';

// Правила смотрят на респондента анкеты и на `isAdmin()` субъекта; остальные
// роли они не различают — отказ проверен одной строкой.

const questionnaire = QuestionnaireAr.restore(stored('in_progress'));
const ctx = { questionnaire };
const { hasRespondent, isRespondent, isAdmin, canAccess, canListFor } =
  QuestionnairePolicy.rules;

describe('QuestionnairePolicy.hasRespondent', () => {
  it('человек — allowed, системный вызов без человека — denied правилом hasRespondent', () => {
    expect(
      hasRespondent.evaluate(openSchoolSubject({ uuid: RESPONDENT }), {})
        .allowed,
    ).toBe(true);
    expect(hasRespondent.evaluate(undefined, {})).toMatchObject({
      allowed: false,
      rule: 'hasRespondent',
    });
  });
});

describe('QuestionnairePolicy.isRespondent', () => {
  it('респондент анкеты — allowed, роли не важны', () => {
    expect(
      isRespondent.evaluate(openSchoolSubject({ uuid: RESPONDENT }), ctx)
        .allowed,
    ).toBe(true);
  });

  it('другой пользователь — denied', () => {
    expect(
      isRespondent.evaluate(openSchoolSubject({ uuid: OTHER_USER }), ctx),
    ).toMatchObject({
      allowed: false,
      rule: 'isRespondent',
    });
  });

  it('admin, не респондент — denied', () => {
    expect(
      isRespondent.evaluate(
        openSchoolSubject({ uuid: ADMIN_USER, admin: true }),
        ctx,
      ),
    ).toMatchObject({
      allowed: false,
      rule: 'isRespondent',
    });
  });
});

describe('QuestionnairePolicy.isAdmin', () => {
  it('роль admin — allowed', () => {
    expect(
      isAdmin.evaluate(openSchoolSubject({ uuid: ADMIN_USER, admin: true }), {})
        .allowed,
    ).toBe(true);
  });

  it('не админ (ментор) — denied', () => {
    expect(
      isAdmin.evaluate(
        openSchoolSubject({ uuid: OTHER_USER, school: ['MENTOR'] }),
        {},
      ),
    ).toMatchObject({
      allowed: false,
      rule: 'isAdmin',
    });
  });
});

describe('QuestionnairePolicy.canAccess', () => {
  it('респондент — allowed', () => {
    expect(
      canAccess.evaluate(openSchoolSubject({ uuid: RESPONDENT }), ctx).allowed,
    ).toBe(true);
  });

  it('admin читает и правит чужую анкету — allowed', () => {
    expect(
      canAccess.evaluate(
        openSchoolSubject({ uuid: ADMIN_USER, admin: true }),
        ctx,
      ).allowed,
    ).toBe(true);
  });

  it('чужой не-админ — denied', () => {
    expect(
      canAccess.evaluate(openSchoolSubject({ uuid: OTHER_USER }), ctx),
    ).toMatchObject({
      allowed: false,
      rule: 'canAccess',
    });
  });
});

describe('QuestionnairePolicy.canListFor', () => {
  it('свой список — allowed', () => {
    expect(
      canListFor.evaluate(openSchoolSubject({ uuid: RESPONDENT }), {
        userId: RESPONDENT,
      }).allowed,
    ).toBe(true);
  });

  it('admin — чужой список allowed', () => {
    expect(
      canListFor.evaluate(
        openSchoolSubject({ uuid: ADMIN_USER, admin: true }),
        { userId: RESPONDENT },
      ).allowed,
    ).toBe(true);
  });

  it('чужой список — denied', () => {
    const decision = canListFor.evaluate(
      openSchoolSubject({ uuid: OTHER_USER }),
      {
        userId: RESPONDENT,
      },
    );
    expect(decision).toMatchObject({ allowed: false, rule: 'canListFor' });
  });
});
