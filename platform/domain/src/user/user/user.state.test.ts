import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';
import { UserArDef } from './user.ar';
import { USER } from './user.fixture';

// Проверки схемы состояния пользователя (TST-09: логика модуля, не поля).
const record = {
  uuid: USER,
  name: 'Иван',
  telegramId: 123,
  roles: ['GUEST'],
  createdAt: Date.UTC(2026, 5, 25, 12),
};

const parse = (value: unknown) => v.safeParse(UserArDef.state, value);

describe('UserState — роли и имя', () => {
  it('имя обрезается по краям', () => {
    const res = parse({ ...record, name: '  Иван  ' });
    expect(res.success && res.output.name).toBe('Иван');
  });

  it('запись со STUDENT отклоняется: роль снята (скрипт миграции чистит данные)', () => {
    expect(parse({ ...record, roles: ['STUDENT'] }).success).toBe(false);
  });

  it.each([
    {
      title: 'admin: false — нет признака, а не «нет»',
      value: { ...record, admin: false },
    },
    { title: 'пустой roles', value: { ...record, roles: [] } },
    { title: 'пустой nick после trim', value: { ...record, nick: '  ' } },
  ])('отклоняет: $title', ({ value }) => {
    expect(parse(value).success).toBe(false);
  });
});

describe('UserState — новый вид администратора', () => {
  it('запись без roles с admin читается', () => {
    const { roles: _, ...fresh } = record;
    const res = parse({ ...fresh, admin: true });
    expect(res.success && res.output).toMatchObject({ admin: true });
    expect(res.success && 'roles' in res.output).toBe(false);
  });
});

describe('UserState — имя старой записи', () => {
  it('имя «.» читается: правило имени действует на вводе, а не при чтении записи', () => {
    const res = parse({ ...record, name: '.' });
    expect(res.success && res.output.name).toBe('.');
  });
});
