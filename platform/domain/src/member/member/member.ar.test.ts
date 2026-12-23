import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { DirectChannel } from './direct-channel';
import { MemberAr } from './member.ar';
import type { MemberDirectChannel, MemberState } from './member.state';

const ID = '11111111-1111-4111-8111-111111111111';
const T0 = Date.UTC(2026, 5, 1, 10);
const T1 = Date.UTC(2026, 5, 2);

const stored = (overrides: Partial<MemberState> = {}): MemberState => ({
  uuid: ID,
  roles: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...overrides,
});

const changed = (overrides: Partial<MemberState>): MemberState => ({
  ...stored(overrides),
  updatedAt: T1,
  version: 1,
});

const channel = (directChannel: MemberDirectChannel) => ({ directChannel });

describe('MemberAr.create', () => {
  it('новый участник: ролей нет, личка неизвестна', () => {
    const ar = expectOk(MemberAr.create({ uuid: ID }, T0));

    expect(ar.snapshot()).toStrictEqual(stored());
  });
});

describe('MemberAr.setDirectChannel', () => {
  it.each([
    { title: 'неизвестно', from: {}, to: 'open' as const },
    { title: 'неизвестно', from: {}, to: 'blocked' as const },
    { title: 'open', from: channel('open'), to: 'blocked' as const },
    { title: 'blocked', from: channel('blocked'), to: 'open' as const },
  ])('$title → $to: записано, версия и время обновлены', ({ from, to }) => {
    const ar = MemberAr.restore(stored({ roles: ['AUTHOR'], ...from }));

    expectOk(ar.setDirectChannel(to, T1));

    expect(ar.snapshot()).toStrictEqual(
      changed({ roles: ['AUTHOR'], directChannel: to }),
    );
  });

  it.each(['open', 'blocked'] as const)('снова %s — без изменений', (same) => {
    const ar = MemberAr.restore(stored({ directChannel: same }));

    expectOk(ar.setDirectChannel(same, T1));

    expect(ar.snapshot()).toStrictEqual(stored({ directChannel: same }));
  });
});

describe('MemberAr: роли', () => {
  it('выдача: роль записана, личка цела', () => {
    const ar = MemberAr.restore(stored({ directChannel: 'blocked' }));

    expectOk(ar.grantRole('AUTHOR', T1));

    expect(ar.snapshot()).toStrictEqual(
      changed({ roles: ['AUTHOR'], directChannel: 'blocked' }),
    );
  });

  it('вторая роль встаёт рядом с первой, снимается только названная', () => {
    const ar = MemberAr.restore(stored({ roles: ['AUTHOR'] }));

    expectOk(ar.grantRole('MODERATOR', T1));
    expect(ar.snapshot().roles).toEqual(['AUTHOR', 'MODERATOR']);

    expectOk(ar.revokeRole('AUTHOR', T1));
    expect(ar.snapshot().roles).toEqual(['MODERATOR']);
  });

  it('роль уже есть — без изменений', () => {
    const ar = MemberAr.restore(stored({ roles: ['AUTHOR'] }));

    expectOk(ar.grantRole('AUTHOR', T1));

    expect(ar.snapshot()).toStrictEqual(stored({ roles: ['AUTHOR'] }));
  });

  it('снятие последней роли: список пуст, личка цела', () => {
    const ar = MemberAr.restore(
      stored({ roles: ['AUTHOR'], directChannel: 'open' }),
    );

    expectOk(ar.revokeRole('AUTHOR', T1));

    expect(ar.snapshot()).toStrictEqual(
      changed({ roles: [], directChannel: 'open' }),
    );
  });

  it('снимать нечего — без изменений', () => {
    const ar = MemberAr.restore(stored());

    expectOk(ar.revokeRole('AUTHOR', T1));

    expect(ar.snapshot()).toStrictEqual(stored());
  });
});

describe('MemberAr: закрыта ли личка', () => {
  it.each([
    { title: 'blocked', facts: channel('blocked'), closed: true },
    { title: 'open', facts: channel('open'), closed: false },
    { title: 'неизвестно', facts: {}, closed: false },
  ])('$title — закрыта: $closed', ({ facts, closed }) => {
    const ar = MemberAr.restore(stored(facts));

    expect(new DirectChannel(ar.view().directChannel).isClosed()).toBe(closed);
    expect(ar.isDirectChannelReachable()).toBe(!closed);
  });
});

describe('MemberAr.view', () => {
  it('uuid, роли и личка — без дат и версии', () => {
    const ar = MemberAr.restore(
      stored({ roles: ['AUTHOR'], directChannel: 'blocked' }),
    );

    expect(ar.view()).toStrictEqual({
      uuid: ID,
      roles: ['AUTHOR'],
      directChannel: 'blocked',
    });
  });

  it('личка неизвестна — нет и ключа', () => {
    expect(MemberAr.restore(stored()).view()).toStrictEqual({
      uuid: ID,
      roles: [],
    });
  });

  it('роли — копия: правка ответа запись не меняет', () => {
    const ar = MemberAr.restore(stored());

    ar.view().roles.push('AUTHOR');

    expect(ar.snapshot().roles).toEqual([]);
  });
});
