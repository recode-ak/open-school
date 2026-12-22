import { describe, expect, test } from 'bun:test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';
import { DataDirGuard } from './data-dir-guard';

const tmp = useTempDir('data-dir-guard-');

const FILE = 'users/users.json';

/** Запись из README.md: без `updatedAt` и `version`, как у первого администратора. */
const PERSON = {
  uuid: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Никита',
  telegramId: 123456789,
  roles: ['ADMIN', 'MENTOR'],
  createdAt: 1778676960000,
};
const BROKEN = {
  ...PERSON,
  uuid: '550e8400-e29b-41d4-a716-446655440002',
  telegramId: 'не число',
};

const writePeople = (text: string) => {
  mkdirSync(tmp().file('users'), { recursive: true });
  writeFileSync(tmp().file(FILE), text);
};

/** Всё содержимое каталога: путь → текст файла. */
const contents = () =>
  Object.fromEntries(
    readdirSync(tmp().path, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((path) => [path, readFileSync(path, 'utf8')]),
  );

/** Текст отказа; проверка прошла — `undefined`. */
const refusal = () =>
  new DataDirGuard(tmp().path).ensureReady().then(
    () => undefined,
    (error: Error) => error.message,
  );

describe('DataDirGuard', () => {
  test.each([
    ['файла людей нет', undefined, 'нет файла людей'],
    ['список людей пуст', '[]', 'нет ни одной записи'],
    ['битый JSON', '[{ "name": "Никита"', 'не читается'],
    ['не список записей', '{}', 'не читается: это не JSON-список'],
    [
      'запись не по схеме',
      JSON.stringify([PERSON, BROKEN]),
      `записей с ошибкой — 1, первая — индекс 1 (${BROKEN.uuid})`,
    ],
  ])(
    '%s — отказ с причиной и путём, каталог прежний',
    async (_, people, reason) => {
      writeFileSync(tmp().file('world.json'), '{}');
      if (people !== undefined) writePeople(people);
      const before = contents();

      const message = await refusal();

      expect(message).toContain(reason);
      expect(message).toContain(tmp().file(FILE));
      expect(contents()).toEqual(before);
    },
  );

  test('каталога данных нет — отказ, каталог не создан', async () => {
    const dbDir = tmp().file('опечатка');

    await expect(new DataDirGuard(dbDir).ensureReady()).rejects.toThrow(
      join(dbDir, FILE),
    );
    expect(readdirSync(tmp().path)).toEqual([]);
  });

  test('в отказе нет данных человека', async () => {
    writePeople(JSON.stringify([BROKEN]));

    const message = await refusal();

    expect(message).toBeString();
    expect(message).not.toContain(BROKEN.name);
    expect(message).not.toContain(BROKEN.telegramId);
  });

  test('люди читаются — проходит; прочие файлы не проверяются', async () => {
    writePeople(JSON.stringify([PERSON]));
    mkdirSync(tmp().file('wish'));
    writeFileSync(tmp().file('wish/wishes.json'), '{ не json');

    expect(await refusal()).toBeUndefined();
  });
});
