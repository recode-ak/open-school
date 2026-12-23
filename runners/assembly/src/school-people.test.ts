import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { SchoolPeople } from './school-people';
import { usersSource } from './users-source';

// Имя, ник, копия и пауза после сбоя — тесты пакета `open-users`; здесь —
// чтение без сборки приложения и без следа в каталоге.

const tmp = useTempDir('school-people-');

const FILE = 'users/users.json';
const KNOWN = {
  uuid: testUuid(1),
  name: 'Анна',
  telegramId: 11,
  createdAt: 1778676960000,
};
/** Порт закрыт: отвечать некому. */
const DEAD = 'http://127.0.0.1:9';

describe('SchoolPeople.byIds', () => {
  test('люди из файла: известный — целиком, незнакомого нет; каталог прежний', async () => {
    const text = JSON.stringify([KNOWN]);
    await Bun.write(tmp().file(FILE), text);
    const people = new SchoolPeople(
      usersSource(tmp().path, undefined),
      'development',
    );

    expect(await people.byIds([testUuid(2), KNOWN.uuid])).toEqual({
      users: [KNOWN],
      unavailable: [],
    });
    expect(await Bun.file(tmp().file(FILE)).text()).toBe(text);
    expect(readdirSync(tmp().path)).toEqual(['users']);
  });

  test('сервис молчит — исключение с кодом, а не «никого нет»', async () => {
    const people = new SchoolPeople(
      usersSource(tmp().path, DEAD),
      'production',
    );

    await expect(people.byIds([KNOWN.uuid])).rejects.toThrow(
      'SERVICE_UNAVAILABLE',
    );
  });

  test('production на файле людей — отказ', () => {
    expect(
      () => new SchoolPeople(usersSource(tmp().path, undefined), 'production'),
    ).toThrow('production');
  });
});
