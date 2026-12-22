import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import { UserAr, UserArDef } from './user.ar';
import { stored, T0, T1, USER } from './user.fixture';
import type { UserRole, UserState } from './user.state';
import { USER_NAME_DEFAULT } from './user-name';

// Перенос `a-root.test.ts` (create/register/addRole) на Ar по Def (TST-08).
// «Нарушение инвариантов бросает» не переносится: Ar не бросает (TST-09).

const restore = (...roles: UserRole[]) => UserAr.restore(stored({ roles }));

const input = { uuid: USER, telegramId: 789, name: 'Анна' };

describe('UserAr.create', () => {
  it('новый гость: GUEST, directChannel open, createdAt = updatedAt = at, version 0', () => {
    const ar = expectOk(UserAr.create(input, T0));
    expect(ar.snapshot()).toEqual({
      ...input,
      roles: ['GUEST'],
      directChannel: 'open',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it.each(['', '   ', undefined])('nick %j — не записывается', (nick) => {
    const ar = expectOk(UserAr.create({ ...input, nick }, T0));
    expect('nick' in ar.snapshot()).toBe(false);
  });

  it('nick обрезается; снимок равен разбору состояния', () => {
    const ar = expectOk(UserAr.create({ ...input, nick: ' anna ' }, T0));
    const snapshot = ar.snapshot();
    expect(snapshot.nick).toBe('anna');
    const res = v.safeParse(UserArDef.state, snapshot);
    expect(res.success).toBe(true);
    if (res.success) expect(snapshot).toEqual(res.output);
  });
});

describe('UserAr.create — имя и источник регистрации', () => {
  it('пригодное сырое имя очищается, nameSource не пишется', () => {
    const ar = expectOk(
      UserAr.create({ ...input, name: '  Анна\u200B Иванова ' }, T0),
    );
    expect(ar.snapshot().name).toBe('Анна Иванова');
    expect('nameSource' in ar.snapshot()).toBe(false);
  });

  it.each([
    { title: 'непригодное', name: '.' },
    { title: 'пустое', name: '' },
    { title: 'отсутствующее', name: undefined },
  ])('$title имя — «Без имени» и nameSource default', ({ name }) => {
    const ar = expectOk(
      UserAr.create({ uuid: USER, telegramId: 789, name }, T0),
    );
    expect(ar.snapshot()).toMatchObject({
      name: USER_NAME_DEFAULT,
      nameSource: 'default',
    });
  });
});

describe('UserAr.rename', () => {
  // Имя приходит уже очищенным схемой `UserName` входа UC; Ar правило не дублирует.
  it('новое имя: name, nameSource given, version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored({ nameSource: 'default' }));
    expectOk(ar.rename('Марина', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ name: 'Марина', nameSource: 'given' }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('новое имя при nameSource given — имя меняется, given остаётся', () => {
    const ar = UserAr.restore(stored({ nameSource: 'given' }));
    expectOk(ar.rename('Марина', T1));
    expect(ar.snapshot()).toMatchObject({
      name: 'Марина',
      nameSource: 'given',
      version: 1,
    });
  });

  it('то же имя при nameSource given — без изменений', () => {
    const ar = UserAr.restore(stored({ name: 'Марина', nameSource: 'given' }));
    expectOk(ar.rename('Марина', T1));
    expect(ar.snapshot()).toEqual(
      stored({ name: 'Марина', nameSource: 'given' }),
    );
  });

  it.each([
    { title: 'нет nameSource', nameSource: undefined },
    { title: 'nameSource default', nameSource: 'default' as const },
  ])('то же имя, $title — проставляется given', ({ nameSource }) => {
    const ar = UserAr.restore(stored({ name: 'Марина', nameSource }));
    expectOk(ar.rename('Марина', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ name: 'Марина', nameSource: 'given' }),
      updatedAt: T1,
      version: 1,
    });
  });
});

describe('UserAr.setTimeZone', () => {
  it('задаёт зону, version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.setTimeZone('Asia/Oral', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ timeZone: 'Asia/Oral' }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('та же зона — без изменений', () => {
    const ar = UserAr.restore(stored({ timeZone: 'Asia/Oral' }));
    expectOk(ar.setTimeZone('Asia/Oral', T1));
    expect(ar.snapshot()).toEqual(stored({ timeZone: 'Asia/Oral' }));
  });

  it('сброс: ключ timeZone убирается из состояния', () => {
    const ar = UserAr.restore(stored({ timeZone: 'Asia/Oral' }));
    expectOk(ar.setTimeZone(undefined, T1));
    expect('timeZone' in ar.snapshot()).toBe(false);
    expect(ar.snapshot()).toMatchObject({ updatedAt: T1, version: 1 });
  });

  it('сброс без заданной зоны — без изменений', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.setTimeZone(undefined, T1));
    expect(ar.snapshot()).toEqual(stored());
  });
});

describe('UserAr.syncNick', () => {
  it('ник расходится — записывается, version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored({ nick: 'old' }));
    expectOk(ar.syncNick('new', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ nick: 'new' }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('ник совпадает — без изменений', () => {
    const ar = UserAr.restore(stored({ nick: 'anna' }));
    expectOk(ar.syncNick('anna', T1));
    expect(ar.snapshot()).toEqual(stored({ nick: 'anna' }));
  });

  it('смена регистра — расхождение, записывается', () => {
    const ar = UserAr.restore(stored({ nick: 'anna' }));
    expectOk(ar.syncNick('Anna', T1));
    expect(ar.snapshot()).toMatchObject({ nick: 'Anna', version: 1 });
  });

  it('края обрезаются: с пробелами записывается обрезанный, равный текущему — без записи', () => {
    const fresh = UserAr.restore(stored());
    expectOk(fresh.syncNick('  anna  ', T1));
    expect(fresh.snapshot().nick).toBe('anna');

    const same = UserAr.restore(stored({ nick: 'anna' }));
    expectOk(same.syncNick('  anna  ', T1));
    expect(same.snapshot()).toEqual(stored({ nick: 'anna' }));
  });

  it('ник снят в Telegram — ключ nick убирается', () => {
    const ar = UserAr.restore(stored({ nick: 'anna' }));
    expectOk(ar.syncNick(undefined, T1));
    expect('nick' in ar.snapshot()).toBe(false);
    expect(ar.snapshot()).toMatchObject({ updatedAt: T1, version: 1 });
  });

  it.each(['', '   '])('пустой ник %j — то же, что снять', (nick) => {
    const ar = UserAr.restore(stored({ nick: 'anna' }));
    expectOk(ar.syncNick(nick, T1));
    expect('nick' in ar.snapshot()).toBe(false);
    expect(ar.snapshot().version).toBe(1);
  });

  it('ника не было и нет — без изменений', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.syncNick(undefined, T1));
    expect(ar.snapshot()).toEqual(stored());
  });
});

describe('UserAr.setDirectChannel', () => {
  it('смена open → blocked: version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored({ directChannel: 'open' }));
    expectOk(ar.setDirectChannel('blocked', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ directChannel: 'blocked' }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('тот же признак — без изменений', () => {
    const ar = UserAr.restore(stored({ directChannel: 'blocked' }));
    expectOk(ar.setDirectChannel('blocked', T1));
    expect(ar.snapshot()).toEqual(stored({ directChannel: 'blocked' }));
  });

  it('из неизвестного (нет поля) — записывается', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.setDirectChannel('open', T1));
    expect(ar.snapshot()).toMatchObject({ directChannel: 'open', version: 1 });
  });
});

describe('UserAr.addRole', () => {
  it('добавляет роль, version и updatedAt обновлены', () => {
    const ar = restore('ADMIN');
    expectOk(ar.addRole('SUBSCRIBER', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ roles: ['ADMIN', 'SUBSCRIBER'] }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('роль уже есть — ok без изменений (version и updatedAt те же)', () => {
    const ar = restore('ADMIN');
    expectOk(ar.addRole('ADMIN', T1));
    expect(ar.snapshot()).toEqual(stored({ roles: ['ADMIN'] }));
  });
});

describe('UserAr.removeRole', () => {
  it('снимает роль, остальные остаются', () => {
    const ar = restore('MENTOR', 'ADMIN');
    expectOk(ar.removeRole('MENTOR', T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ roles: ['ADMIN'] }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('последняя роль снята — остаётся GUEST', () => {
    const ar = restore('ADMIN');
    expectOk(ar.removeRole('ADMIN', T1));
    expect(ar.snapshot().roles).toEqual(['GUEST']);
    expect(ar.snapshot().version).toBe(1);
  });

  it('роли нет — ok без изменений', () => {
    const ar = restore('ADMIN');
    expectOk(ar.removeRole('MENTOR', T1));
    expect(ar.snapshot()).toEqual(stored({ roles: ['ADMIN'] }));
  });
});

/** Администратор записан прежним видом, новым и обоими сразу. */
const ADMINS: { title: string; facts: Partial<UserState> }[] = [
  { title: 'роль ADMIN', facts: { roles: ['ADMIN'] } },
  { title: 'признак admin', facts: { admin: true } },
  { title: 'и роль, и признак', facts: { roles: ['ADMIN'], admin: true } },
  { title: 'признак без roles', facts: { roles: undefined, admin: true } },
];

describe('UserAr.isAdmin', () => {
  it.each(ADMINS)('$title — администратор', ({ facts }) => {
    expect(UserAr.restore(stored(facts)).isAdmin()).toBe(true);
  });

  it.each([
    { title: 'другие роли', facts: { roles: ['AUTHOR', 'MENTOR'] } },
    { title: 'нет ни roles, ни admin', facts: { roles: undefined } },
  ] satisfies typeof ADMINS)('$title — нет', ({ facts }) => {
    expect(UserAr.restore(stored(facts)).isAdmin()).toBe(false);
  });
});

describe('UserAr.grantAdmin', () => {
  it('признак записан, роли целы, version и updatedAt обновлены', () => {
    const ar = restore('AUTHOR');
    expectOk(ar.grantAdmin(T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ roles: ['AUTHOR'], admin: true }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('признак уже есть — без изменений', () => {
    const ar = UserAr.restore(stored({ admin: true }));
    expectOk(ar.grantAdmin(T1));
    expect(ar.snapshot()).toEqual(stored({ admin: true }));
  });
});

describe('UserAr.revokeAdmin', () => {
  it.each(ADMINS)(
    '$title — больше не администратор, ключа admin нет',
    ({ facts }) => {
      const ar = UserAr.restore(stored(facts));
      expectOk(ar.revokeAdmin(T1));
      expect(ar.isAdmin()).toBe(false);
      expect('admin' in ar.snapshot()).toBe(false);
      expect(ar.snapshot()).toMatchObject({ updatedAt: T1, version: 1 });
    },
  );

  it('прочие роли остаются', () => {
    const ar = restore('ADMIN', 'AUTHOR');
    expectOk(ar.revokeAdmin(T1));
    expect(ar.snapshot().roles).toEqual(['AUTHOR']);
  });

  it('не администратор — без изменений', () => {
    const ar = restore('AUTHOR');
    expectOk(ar.revokeAdmin(T1));
    expect(ar.snapshot()).toEqual(stored({ roles: ['AUTHOR'] }));
  });
});

// Пока лежат оба вида записи: прежние операции не оставляют администратора
// снятым наполовину и читают запись без `roles`.
describe('UserAr: прежние роли рядом с признаком admin', () => {
  it.each(ADMINS)(
    'removeRole ADMIN, $title — не администратор',
    ({ facts }) => {
      const ar = UserAr.restore(stored(facts));
      expectOk(ar.removeRole('ADMIN', T1));
      expect(ar.isAdmin()).toBe(false);
    },
  );

  it('addRole к записи без roles — список из одной роли', () => {
    const ar = UserAr.restore(stored({ roles: undefined }));
    expectOk(ar.addRole('AUTHOR', T1));
    expect(ar.snapshot().roles).toEqual(['AUTHOR']);
  });
});

describe('UserAr.view', () => {
  it('полная запись — всё, кроме номера и ника Telegram', () => {
    const user = UserAr.restore(
      stored({
        roles: ['MENTOR', 'ADMIN'],
        nick: 'ivan',
        timeZone: 'Asia/Oral',
        nameSource: 'given',
        directChannel: 'blocked',
      }),
    );

    expect(user.view()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      nameSource: 'given',
      roles: ['MENTOR', 'ADMIN'],
      timeZone: 'Asia/Oral',
      directChannel: 'blocked',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('необязательных полей в записи нет — нет и ключей', () => {
    expect(UserAr.restore(stored()).view()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      roles: ['GUEST'],
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('администратор новым видом — admin в ответе, ключа roles нет', () => {
    const { roles: _, ...record } = stored({ admin: true });

    expect(UserAr.restore(record).view()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      admin: true,
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('роли — копия: правка ответа запись не меняет', () => {
    const user = UserAr.restore(stored({ roles: ['MENTOR'] }));

    user.view().roles?.push('ADMIN');

    expect(user.snapshot().roles).toEqual(['MENTOR']);
  });
});

describe('UserAr.telegram', () => {
  it('номер и ник — и больше ничего о человеке', () => {
    const user = UserAr.restore(stored({ nick: 'ivan', roles: ['ADMIN'] }));

    expect(user.telegram()).toStrictEqual({ telegramId: 123, nick: 'ivan' });
  });

  it('ника нет — нет и ключа', () => {
    expect(UserAr.restore(stored()).telegram()).toStrictEqual({
      telegramId: 123,
    });
  });
});

describe('UserAr.publicView', () => {
  it('чужим — только поля показа: номера и ника Telegram, ролей, зоны и версии нет', () => {
    const user = UserAr.restore(
      stored({
        roles: ['MENTOR', 'ADMIN'],
        nick: 'ivan',
        timeZone: 'Asia/Oral',
        nameSource: 'given',
        directChannel: 'blocked',
      }),
    );

    expect(user.publicView()).toEqual({
      uuid: USER,
      name: 'Иван',
      nameSource: 'given',
      directChannel: 'blocked',
      createdAt: T0,
    });
  });

  it('нет источника имени и канала — нет и ключей', () => {
    expect(Object.keys(UserAr.restore(stored()).publicView()).sort()).toEqual([
      'createdAt',
      'name',
      'uuid',
    ]);
  });
});
