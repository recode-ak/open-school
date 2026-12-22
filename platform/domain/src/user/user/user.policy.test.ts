import { describe, expect, it } from 'bun:test';
import { allowed } from 'dmg-core';
import { UserAr } from './user.ar';
import { stored } from './user.fixture';
import { UserPolicy } from './user.policy';
import type { UserRole } from './user.state';

// Перенос `policy.test.ts` (TST-08): canAddRole/canRemoveRole → canManageRoles.
// Ветки canCreate (С2) и isAuthor (Т4) не переносятся.

const who = (...roles: UserRole[]) => UserAr.restore(stored({ roles }));

const { canListUsers, canManageAdmins, canManageRoles } = UserPolicy.rules;

describe('UserPolicy.canManageRoles', () => {
  it('админ — allowed', () => {
    expect(canManageRoles.evaluate(who('ADMIN'), {})).toEqual(allowed);
  });

  it('админ среди других ролей — allowed', () => {
    expect(canManageRoles.evaluate(who('MENTOR', 'ADMIN'), {})).toEqual(
      allowed,
    );
  });

  it('не админ — denied правилом canManageRoles', () => {
    expect(canManageRoles.evaluate(who('MENTOR'), {})).toMatchObject({
      allowed: false,
      rule: 'canManageRoles',
    });
  });
});

describe('UserPolicy.canListUsers', () => {
  it('админ — allowed', () => {
    expect(canListUsers.evaluate(who('ADMIN'), {})).toEqual(allowed);
  });

  it('не админ — denied правилом canListUsers', () => {
    expect(canListUsers.evaluate(who('MENTOR'), {})).toMatchObject({
      allowed: false,
      rule: 'canListUsers',
    });
  });
});

describe('UserPolicy.canManageAdmins', () => {
  it('админ — allowed', () => {
    expect(canManageAdmins.evaluate(who('ADMIN'), {})).toEqual(allowed);
  });

  it('не админ — denied правилом canManageAdmins', () => {
    expect(canManageAdmins.evaluate(who('AUTHOR'), {})).toMatchObject({
      allowed: false,
      rule: 'canManageAdmins',
    });
  });
});
