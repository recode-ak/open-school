import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';
import { UserArDef } from './user.ar';
import { USER } from './user.fixture';

// Проверки схемы состояния пользователя (TST-09: логика модуля, не поля).
const record = {
  uuid: USER,
  name: 'Иван',
  telegramId: 123,
  createdAt: Date.UTC(2026, 5, 25, 12),
};

const parse = (value: unknown) => v.safeParse(UserArDef.state, value);

describe('UserState — поля', () => {
  it('имя обрезается по краям', () => {
    const res = parse({ ...record, name: '  Иван  ' });
    expect(res.success && res.output.name).toBe('Иван');
  });

  it.each([
    {
      title: 'admin: false — нет признака, а не «нет»',
      value: { ...record, admin: false },
    },
    { title: 'пустой nick после trim', value: { ...record, nick: '  ' } },
  ])('отклоняет: $title', ({ value }) => {
    expect(parse(value).success).toBe(false);
  });
});

describe('UserState — запись прежнего вида', () => {
  it('читается без ролей и лички: администратором роль ADMIN не делает', () => {
    const old = { ...record, roles: ['ADMIN'], directChannel: 'blocked' };
    const res = parse(old);
    expect(res.success && res.output).toEqual({
      ...record,
      updatedAt: record.createdAt,
      version: 0,
    });
  });
});

describe('UserState — имя старой записи', () => {
  it('имя «.» читается: правило имени действует на вводе, а не при чтении записи', () => {
    const res = parse({ ...record, name: '.' });
    expect(res.success && res.output.name).toBe('.');
  });
});
