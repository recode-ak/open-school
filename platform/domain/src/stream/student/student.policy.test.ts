import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { allowed } from 'dmg-core';
import { StreamAr } from '../stream/stream.ar';
import {
  MENTOR,
  OTHER_MENTOR,
  stored as streamStored,
} from '../stream/stream.fixture';
import { StudentAr } from './student.ar';
import { OTHER_USER, stored, USER } from './student.fixture';
import { StudentPolicy } from './student.policy';

// Перенос `policy.test.ts` (canViewProgress, canCompleteStep, canManageStudent)
// на Policy по Def (TST-02). Субъект — `OpenSchoolSubject`.
// `canCompleteStep` теперь действует: `isSelf` — для завершения шага и выхода.

const student = StudentAr.restore(stored('active'));
const stream = StreamAr.restore(streamStored('active'));
const ctx = { student, stream };

const { isSelf, canComplete, canReinstate, canDecideRequest } =
  StudentPolicy.rules;

// `isSelf` роль не читает: владелец — allowed, чужой (ментор потока) и модератор —
// denied. Модератор и сам студент — роли, которые пропускает соседнее правило, —
// отдельной строкой в каждом правиле, которое их не пропускает: `canComplete`
// (сам студент — denied), `canReinstate`, `canDecideRequest`
// (`mentorOnly`: модератор-не-ментор и сам студент — denied).
// Статус записи правила не читает, текст отказа (`denyMessage`) — объявление.
describe('StudentPolicy.isSelf', () => {
  it('владелец записи — allowed', () => {
    expect(
      isSelf.evaluate(openSchoolSubject({ uuid: USER }), { student }),
    ).toEqual(allowed);
  });

  it('не владелец (даже ментор потока) — denied', () => {
    expect(
      isSelf.evaluate(openSchoolSubject({ uuid: MENTOR }), { student }),
    ).toMatchObject({
      allowed: false,
      rule: 'isSelf',
    });
  });

  it('модератор, не владелец — denied', () => {
    expect(
      isSelf.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        {
          student,
        },
      ),
    ).toMatchObject({ allowed: false, rule: 'isSelf' });
  });
});

describe('StudentPolicy.canComplete', () => {
  it('ментор потока — allowed', () => {
    expect(
      canComplete.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx),
    ).toEqual(allowed);
  });

  it('модератор, не ментор потока — allowed', () => {
    expect(
      canComplete.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('ментор чужого потока — denied', () => {
    expect(
      canComplete.evaluate(openSchoolSubject({ uuid: OTHER_MENTOR }), ctx),
    ).toMatchObject({
      allowed: false,
      rule: 'canComplete',
    });
  });

  it('сам студент, не ментор и не модератор — denied', () => {
    expect(
      canComplete.evaluate(openSchoolSubject({ uuid: USER }), ctx),
    ).toMatchObject({
      allowed: false,
      rule: 'canComplete',
    });
  });
});

describe.each([
  ['canReinstate', canReinstate],
  ['canDecideRequest', canDecideRequest],
] as const)('StudentPolicy.%s — только ментор потока', (name, rule) => {
  it('ментор потока — allowed', () => {
    expect(rule.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx)).toEqual(
      allowed,
    );
  });

  it('модератор, не ментор потока — denied', () => {
    expect(
      rule.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        ctx,
      ),
    ).toMatchObject({
      allowed: false,
      rule: name,
    });
  });

  it('сам студент — denied', () => {
    expect(rule.evaluate(openSchoolSubject({ uuid: USER }), ctx)).toMatchObject(
      {
        allowed: false,
        rule: name,
      },
    );
  });
});

// Д-11: «Напомнить позже» — только ментор потока записи; простой читают сам студент
// и ментор потока. Модератор — субъект с признаком `moderator` (урок ревью Ф3, S1).
describe('StudentPolicy.canKeep — только ментор потока', () => {
  const { canKeep } = StudentPolicy.rules;

  it('ментор потока — allowed', () => {
    expect(canKeep.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx)).toEqual(
      allowed,
    );
  });

  it.each([
    ['ментор другого потока', openSchoolSubject({ uuid: OTHER_MENTOR })],
    ['сам студент', openSchoolSubject({ uuid: USER })],
    ['модератор', openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true })],
    ['гость', openSchoolSubject({ uuid: OTHER_USER })],
  ])('%s — denied', (_, subject) => {
    expect(canKeep.evaluate(subject, ctx)).toMatchObject({
      allowed: false,
      rule: 'canKeep',
    });
  });
});

describe('StudentPolicy.canSeeIdle — сам студент или ментор потока', () => {
  const { canSeeIdle } = StudentPolicy.rules;

  it.each([
    ['сам студент', openSchoolSubject({ uuid: USER })],
    ['ментор потока', openSchoolSubject({ uuid: MENTOR })],
  ])('%s — allowed', (_, subject) => {
    expect(canSeeIdle.evaluate(subject, ctx)).toEqual(allowed);
  });

  it.each([
    ['другой студент', openSchoolSubject({ uuid: OTHER_USER })],
    ['ментор другого потока', openSchoolSubject({ uuid: OTHER_MENTOR })],
    ['модератор', openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true })],
  ])('%s — denied', (_, subject) => {
    expect(canSeeIdle.evaluate(subject, ctx)).toMatchObject({
      allowed: false,
      rule: 'canSeeIdle',
    });
  });
});

// Паузу берёт только сам студент: ни ментор потока, ни модератор (spec § 1);
// свой текст отказа — у `isSelf` он о шагах и занятиях.
describe('StudentPolicy.canPause', () => {
  const { canPause } = StudentPolicy.rules;

  it('сам студент — allowed', () => {
    expect(
      canPause.evaluate(openSchoolSubject({ uuid: USER }), { student }),
    ).toEqual(allowed);
  });

  it.each([
    ['ментор потока', openSchoolSubject({ uuid: MENTOR })],
    ['модератор', openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true })],
    ['чужой студент', openSchoolSubject({ uuid: OTHER_USER })],
  ])('%s — denied своим правилом и текстом', (_, subject) => {
    expect(canPause.evaluate(subject, { student })).toEqual({
      allowed: false,
      rule: 'canPause',
      denyMessage: 'Паузу берёт только сам студент',
    });
  });
});
