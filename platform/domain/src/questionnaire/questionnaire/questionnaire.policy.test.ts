import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { QuestionnaireAr } from './questionnaire.ar';
import {
  MODERATOR_USER,
  OTHER_USER,
  RESPONDENT,
  stored,
} from './questionnaire.fixture';
import { QuestionnairePolicy } from './questionnaire.policy';

// Правила смотрят на респондента анкеты и на `isModerator()` субъекта; остальные
// роли они не различают — отказ проверен одной строкой.

const questionnaire = QuestionnaireAr.restore(stored('in_progress'));
const ctx = { questionnaire };
const { hasRespondent, isRespondent, isModerator, canAccess, canListFor } =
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

  it('moderator, не респондент — denied', () => {
    expect(
      isRespondent.evaluate(
        openSchoolSubject({ uuid: MODERATOR_USER, moderator: true }),
        ctx,
      ),
    ).toMatchObject({
      allowed: false,
      rule: 'isRespondent',
    });
  });
});

describe('QuestionnairePolicy.isModerator', () => {
  it('роль moderator — allowed', () => {
    expect(
      isModerator.evaluate(
        openSchoolSubject({ uuid: MODERATOR_USER, moderator: true }),
        {},
      ).allowed,
    ).toBe(true);
  });

  it('не модератор (ментор) — denied', () => {
    expect(
      isModerator.evaluate(
        openSchoolSubject({ uuid: OTHER_USER, school: ['MENTOR'] }),
        {},
      ),
    ).toMatchObject({
      allowed: false,
      rule: 'isModerator',
    });
  });
});

describe('QuestionnairePolicy.canAccess', () => {
  it('респондент — allowed', () => {
    expect(
      canAccess.evaluate(openSchoolSubject({ uuid: RESPONDENT }), ctx).allowed,
    ).toBe(true);
  });

  it('moderator читает и правит чужую анкету — allowed', () => {
    expect(
      canAccess.evaluate(
        openSchoolSubject({ uuid: MODERATOR_USER, moderator: true }),
        ctx,
      ).allowed,
    ).toBe(true);
  });

  it('чужой не модератор — denied', () => {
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

  it('moderator — чужой список allowed', () => {
    expect(
      canListFor.evaluate(
        openSchoolSubject({ uuid: MODERATOR_USER, moderator: true }),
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
