import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { ListUsersUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { useTempDir } from 'dmg-core/testing';
import { NUR_UUID, ScriptApp } from './_app';

// Скрипты пишут в данные от имени администратора: негодный каталог и не
// администратор — отказ до первой записи.

const dir = useTempDir('script-app-');

const NUR = {
  uuid: NUR_UUID,
  name: 'Нур',
  telegramId: 1,
  createdAt: 1778676960000,
};
const PEOPLE = 'users/users.json';
const MEMBERS = 'members/members.json';

const create = async (files: Readonly<Record<string, unknown>>) => {
  for (const [file, rows] of Object.entries(files)) {
    await Bun.write(dir().file(file), JSON.stringify(rows));
  }
  return ScriptApp.create({ dbDir: dir().path });
};

describe('ScriptApp.create', () => {
  test('администратор — приложение работает от его имени', async () => {
    const app = await create({
      [PEOPLE]: [{ ...NUR, admin: true }],
      [MEMBERS]: [],
    });

    const res = await app.run(UserModuleDef, ListUsersUcDef, {});

    expect(res.ok && res.value.map((one) => one.uuid)).toEqual([NUR_UUID]);
  });

  test.each([
    {
      title: 'записи людей прежнего вида',
      files: { [PEOPLE]: [{ ...NUR, roles: ['ADMIN'] }], [MEMBERS]: [] },
      says: 'прежнего вида — 1',
    },
    {
      title: 'файла участников нет',
      files: { [PEOPLE]: [{ ...NUR, admin: true }] },
      says: MEMBERS,
    },
  ])('$title — отказ, каталог прежний', async ({ files, says }) => {
    await expect(create(files)).rejects.toThrow(says);

    expect(readdirSync(dir().path, { recursive: true }).sort()).toEqual(
      Object.keys(files)
        .flatMap((file) => [file.split('/')[0] ?? '', file])
        .sort(),
    );
  });

  test('человек есть, но не администратор — отказ', async () => {
    await expect(create({ [PEOPLE]: [NUR], [MEMBERS]: [] })).rejects.toThrow(
      'не администратор',
    );
  });

  test('человека нет — отказ', async () => {
    await expect(
      create({
        [PEOPLE]: [{ ...NUR, uuid: crypto.randomUUID() }],
        [MEMBERS]: [],
      }),
    ).rejects.toThrow('не найден');
  });
});
