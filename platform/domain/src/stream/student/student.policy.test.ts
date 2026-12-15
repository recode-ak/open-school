import { describe, expect, it } from 'bun:test';
import type { UserView } from '@o-scl/domain/user/contract';
import { userSubject } from '@o-scl/domain/user/testing';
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
// на Policy по Def (TST-02). Субъект — `UserAr` через `userSubject`.
// `canCompleteStep` теперь действует: `isSelf` — для завершения шага и выхода.

const who = (uuid: string, ...roles: UserView['roles']) =>
  userSubject({ uuid, roles });
const student = StudentAr.restore(stored('active'));
const stream = StreamAr.restore(streamStored('active'));
const ctx = { student, stream };

const {
  isSelf,
  canComplete,
  canMarkAbandoned,
  canReinstate,
  canDecideRequest,
} = StudentPolicy.rules;

// `isSelf` роль не читает: владелец — allowed, чужой (ментор потока) и админ —
// denied. Админ и сам студент — роли, которые пропускает соседнее правило, —
// отдельной строкой в каждом правиле, которое их не пропускает: `canComplete`,
// `canMarkAbandoned` (сам студент — denied), `canReinstate`, `canDecideRequest`
// (`mentorOnly`: админ-не-ментор и сам студент — denied).
// Статус записи правила не читает, текст отказа (`denyMessage`) — объявление.
describe('StudentPolicy.isSelf', () => {
  it('владелец записи — allowed', () => {
    expect(isSelf.evaluate(who(USER, 'GUEST'), { student })).toEqual(allowed);
  });

  it('не владелец (даже ментор потока) — denied', () => {
    expect(isSelf.evaluate(who(MENTOR, 'GUEST'), { student })).toMatchObject({
      allowed: false,
      rule: 'isSelf',
    });
  });

  it('админ, не владелец — denied', () => {
    expect(
      isSelf.evaluate(who(OTHER_MENTOR, 'ADMIN'), { student }),
    ).toMatchObject({ allowed: false, rule: 'isSelf' });
  });
});

describe.each([
  ['canComplete', canComplete],
  ['canMarkAbandoned', canMarkAbandoned],
] as const)('StudentPolicy.%s', (name, rule) => {
  it('ментор потока — allowed', () => {
    expect(rule.evaluate(who(MENTOR, 'GUEST'), ctx)).toEqual(allowed);
  });

  it('админ, не ментор потока — allowed', () => {
    expect(rule.evaluate(who(OTHER_MENTOR, 'ADMIN'), ctx)).toEqual(allowed);
  });

  it('ментор чужого потока — denied', () => {
    expect(rule.evaluate(who(OTHER_MENTOR, 'GUEST'), ctx)).toMatchObject({
      allowed: false,
      rule: name,
    });
  });

  it('сам студент, не ментор и не админ — denied', () => {
    expect(rule.evaluate(who(USER, 'GUEST'), ctx)).toMatchObject({
      allowed: false,
      rule: name,
    });
  });
});

describe.each([
  ['canReinstate', canReinstate],
  ['canDecideRequest', canDecideRequest],
] as const)('StudentPolicy.%s — только ментор потока', (name, rule) => {
  it('ментор потока — allowed', () => {
    expect(rule.evaluate(who(MENTOR, 'GUEST'), ctx)).toEqual(allowed);
  });

  it('админ, не ментор потока — denied', () => {
    expect(rule.evaluate(who(OTHER_MENTOR, 'ADMIN'), ctx)).toMatchObject({
      allowed: false,
      rule: name,
    });
  });

  it('сам студент — denied', () => {
    expect(rule.evaluate(who(USER, 'GUEST'), ctx)).toMatchObject({
      allowed: false,
      rule: name,
    });
  });
});

// Д-11: «Оставить» — только ментор потока записи; простой читают сам студент
// и ментор потока. Администратор — субъект с ролью ADMIN (урок ревью Ф3, S1).
describe('StudentPolicy.canKeep — только ментор потока', () => {
  const { canKeep } = StudentPolicy.rules;

  it('ментор потока — allowed', () => {
    expect(canKeep.evaluate(who(MENTOR, 'GUEST'), ctx)).toEqual(allowed);
  });

  it.each([
    ['ментор другого потока', who(OTHER_MENTOR, 'GUEST')],
    ['сам студент', who(USER, 'GUEST')],
    ['администратор', userSubject({ uuid: OTHER_MENTOR, roles: ['ADMIN'] })],
    ['гость', who(OTHER_USER, 'GUEST')],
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
    ['сам студент', who(USER, 'GUEST')],
    ['ментор потока', who(MENTOR, 'GUEST')],
  ])('%s — allowed', (_, subject) => {
    expect(canSeeIdle.evaluate(subject, ctx)).toEqual(allowed);
  });

  it.each([
    ['другой студент', who(OTHER_USER, 'GUEST')],
    ['ментор другого потока', who(OTHER_MENTOR, 'GUEST')],
    ['администратор', userSubject({ uuid: OTHER_MENTOR, roles: ['ADMIN'] })],
  ])('%s — denied', (_, subject) => {
    expect(canSeeIdle.evaluate(subject, ctx)).toMatchObject({
      allowed: false,
      rule: 'canSeeIdle',
    });
  });
});
