import { describe, expect, it } from 'bun:test';
import { OldUserRecord } from './old-user-record';

describe('OldUserRecord', () => {
  it.each([
    { title: 'роли есть', row: { uuid: 'u', roles: ['ADMIN'] }, old: true },
    { title: 'пустой список ролей', row: { roles: [] }, old: true },
    {
      title: 'ролей нет, есть admin',
      row: { uuid: 'u', admin: true },
      old: true,
    },
    { title: 'только личка', row: { directChannel: 'open' }, old: false },
    { title: 'не запись', row: 'roles', old: false },
    { title: 'null', row: null, old: false },
  ])('$title — прежняя: $old', ({ row, old }) => {
    expect(OldUserRecord.is(row)).toBe(old);
  });

  it('count: сколько прежних в файле; файла нет или это не список — ноль', () => {
    const old = { roles: ['GUEST'] };

    expect(OldUserRecord.count([old, { uuid: 'u' }, old])).toBe(2);
    expect(OldUserRecord.count(undefined)).toBe(0);
    expect(OldUserRecord.count({ roles: [] })).toBe(0);
  });
});
