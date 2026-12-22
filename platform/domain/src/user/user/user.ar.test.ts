import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import { UserAr, UserArDef } from './user.ar';
import { stored, T0, T1, USER } from './user.fixture';
import { USER_NAME_DEFAULT } from './user-name';

const input = { uuid: USER, telegramId: 789, name: 'Анна' };

describe('UserAr.create', () => {
  it('новый человек: не администратор, createdAt = updatedAt = at, version 0', () => {
    const ar = expectOk(UserAr.create(input, T0));
    expect(ar.snapshot()).toStrictEqual({
      ...input,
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

describe('UserAr: администратор', () => {
  it('признак есть — администратор, нет — нет', () => {
    expect(UserAr.restore(stored({ admin: true })).isAdmin()).toBe(true);
    expect(UserAr.restore(stored()).isAdmin()).toBe(false);
  });

  it('назначение: признак записан, version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.grantAdmin(T1));
    expect(ar.snapshot()).toEqual({
      ...stored({ admin: true }),
      updatedAt: T1,
      version: 1,
    });
  });

  it('уже администратор — без изменений', () => {
    const ar = UserAr.restore(stored({ admin: true }));
    expectOk(ar.grantAdmin(T1));
    expect(ar.snapshot()).toEqual(stored({ admin: true }));
  });

  it('снятие: ключа admin нет, version и updatedAt обновлены', () => {
    const ar = UserAr.restore(stored({ admin: true }));
    expectOk(ar.revokeAdmin(T1));
    expect(ar.snapshot()).toStrictEqual({
      ...stored(),
      updatedAt: T1,
      version: 1,
    });
  });

  it('снимать нечего — без изменений', () => {
    const ar = UserAr.restore(stored());
    expectOk(ar.revokeAdmin(T1));
    expect(ar.snapshot()).toEqual(stored());
  });
});

describe('UserAr.view', () => {
  it('учётная запись — без номера и ника Telegram, даты изменения и версии', () => {
    const user = UserAr.restore(
      stored({
        admin: true,
        nick: 'ivan',
        timeZone: 'Asia/Oral',
        nameSource: 'given',
      }),
    );

    expect(user.view()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      nameSource: 'given',
      timeZone: 'Asia/Oral',
      admin: true,
      createdAt: T0,
    });
  });

  it('необязательных полей в записи нет — нет и ключей', () => {
    expect(UserAr.restore(stored()).view()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      createdAt: T0,
    });
  });
});

describe('UserAr.telegram', () => {
  it('номер и ник — и больше ничего о человеке', () => {
    const user = UserAr.restore(stored({ nick: 'ivan', admin: true }));

    expect(user.telegram()).toStrictEqual({ telegramId: 123, nick: 'ivan' });
  });

  it('ника нет — нет и ключа', () => {
    expect(UserAr.restore(stored()).telegram()).toStrictEqual({
      telegramId: 123,
    });
  });
});

describe('UserAr.publicView', () => {
  it('чужим — только поля показа: Telegram, признака администратора и зоны нет', () => {
    const user = UserAr.restore(
      stored({
        admin: true,
        nick: 'ivan',
        timeZone: 'Asia/Oral',
        nameSource: 'given',
      }),
    );

    expect(user.publicView()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      nameSource: 'given',
      createdAt: T0,
    });
  });

  it('нет источника имени — нет и ключа', () => {
    expect(UserAr.restore(stored()).publicView()).toStrictEqual({
      uuid: USER,
      name: 'Иван',
      createdAt: T0,
    });
  });
});
