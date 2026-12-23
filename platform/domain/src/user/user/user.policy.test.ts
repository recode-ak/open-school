import { describe, expect, it } from 'bun:test';
import { allowed } from 'dmg-core';
import { UserAr } from './user.ar';
import { stored } from './user.fixture';
import { UserPolicy } from './user.policy';

const admin = UserAr.restore(stored({ admin: true }));
const person = UserAr.restore(stored());

const { canListUsers, canManageAdmins } = UserPolicy.rules;

describe.each([
  { name: 'canListUsers', rule: canListUsers },
  { name: 'canManageAdmins', rule: canManageAdmins },
])('UserPolicy.$name', ({ name, rule }) => {
  it('администратор — allowed', () => {
    expect(rule.evaluate(admin, {})).toEqual(allowed);
  });

  it('не администратор — denied этим правилом', () => {
    expect(rule.evaluate(person, {})).toMatchObject({
      allowed: false,
      rule: name,
    });
  });
});
