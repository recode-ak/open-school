import { describe, expect, test } from 'bun:test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AppMode } from 'dmg-core/app';
import { useTempDir } from 'dmg-core/testing';
import { DataDirGuard } from './data-dir-guard';

const tmp = useTempDir('data-dir-guard-');

const PEOPLE = 'users/users.json';
const MEMBERS = 'members/members.json';

/** Запись из README.md: без `updatedAt` и `version`, как у первого модератора. */
const PERSON = {
  uuid: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Никита',
  telegramId: 123456789,
  createdAt: 1778676960000,
};
const BROKEN = {
  ...PERSON,
  uuid: '550e8400-e29b-41d4-a716-446655440002',
  telegramId: 'не число',
};
const BROKEN_TOO = {
  ...BROKEN,
  uuid: '550e8400-e29b-41d4-a716-446655440003',
};
const OLD = { ...PERSON, roles: ['ADMIN', 'MENTOR'] };
const MEMBER = {
  uuid: PERSON.uuid,
  roles: ['MODERATOR', 'AUTHOR'],
  createdAt: PERSON.createdAt,
};

type Files = Readonly<Record<string, string>>;

const list = (...rows: object[]) => JSON.stringify(rows);

/** Годный каталог: человек и участник. */
const READY: Files = { [PEOPLE]: list(PERSON), [MEMBERS]: list(MEMBER) };

const write = (files: Files) => {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(tmp().file(file)), { recursive: true });
    writeFileSync(tmp().file(file), text);
  }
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
const refusal = (mode: AppMode = 'development') =>
  new DataDirGuard(tmp().path, mode).ensureReady().then(
    () => undefined,
    (error: Error) => error.message,
  );

describe('DataDirGuard', () => {
  test.each<{ title: string; files: Files; file: string; says: string[] }>([
    {
      title: 'файла людей нет',
      files: { [MEMBERS]: '[]' },
      file: PEOPLE,
      says: ['нет файла людей', 'Проверь DB_DIR', 'backup.md', 'README.md'],
    },
    {
      title: 'файла участников нет',
      files: { [PEOPLE]: list(PERSON) },
      file: MEMBERS,
      says: [
        'нет файла участников',
        'роли и личка бота',
        'backup.md',
        'README.md',
      ],
    },
    {
      title: 'список людей пуст',
      files: { ...READY, [PEOPLE]: '[]' },
      file: PEOPLE,
      says: ['в файле людей', 'нет ни одной записи', 'backup.md'],
    },
    {
      title: 'люди — битый JSON',
      files: { ...READY, [PEOPLE]: '[{ "name": "Никита"' },
      file: PEOPLE,
      says: ['файл людей', 'не читается', 'data:audit'],
    },
    {
      title: 'люди — не список записей',
      files: { ...READY, [PEOPLE]: '{}' },
      file: PEOPLE,
      says: ['файл людей', 'не читается: это не JSON-список'],
    },
    {
      title: 'человек не по схеме',
      files: { ...READY, [PEOPLE]: list(PERSON, BROKEN) },
      file: PEOPLE,
      says: [
        'файл людей',
        `записей с ошибкой — 1, первая — индекс 1 (${BROKEN.uuid})`,
      ],
    },
    {
      title: 'ошибки в обоих файлах и прежняя запись рядом',
      files: {
        [PEOPLE]: list(PERSON, BROKEN, BROKEN_TOO, OLD),
        [MEMBERS]: list({ ...MEMBER, roles: ['ADMIN'] }),
      },
      file: PEOPLE,
      says: [
        'файл людей',
        `записей с ошибкой — 2, первая — индекс 1 (${BROKEN.uuid})`,
      ],
    },
    {
      title: 'участники — битый JSON',
      files: { ...READY, [MEMBERS]: '[' },
      file: MEMBERS,
      says: ['файл участников', 'не читается: это не JSON-список'],
    },
    {
      title: 'участник не по схеме',
      files: { ...READY, [MEMBERS]: list({ ...MEMBER, roles: ['ADMIN'] }) },
      file: MEMBERS,
      says: [
        'файл участников',
        `записей с ошибкой — 1, первая — индекс 0 (${MEMBER.uuid})`,
      ],
    },
    {
      title: 'записи прежнего вида, файла участников ещё нет',
      files: { [PEOPLE]: list(OLD, PERSON, OLD) },
      file: PEOPLE,
      says: [
        'прежнего вида — 2',
        'bun run scripts/user-split.ts',
        'docs/guides/ops/user-split.md',
      ],
    },
    {
      title:
        'ключ admin без roles — вид, который ни одна версия не писала в прод',
      files: { ...READY, [PEOPLE]: list(PERSON, { ...PERSON, admin: true }) },
      file: PEOPLE,
      says: ['прежнего вида — 1', 'bun run scripts/user-split.ts'],
    },
  ])(
    '$title — отказ с причиной и путём, каталог прежний',
    async ({ files, file, says }) => {
      write({ ...files, 'world.json': '{}' });
      const before = contents();

      const message = await refusal();

      for (const part of says) expect(message).toContain(part);
      expect(message).toContain(tmp().file(file));
      expect(contents()).toEqual(before);
    },
  );

  test('прежние записи: отказ зовёт на предпросмотр, а не на перенос', async () => {
    write({ [PEOPLE]: list(OLD) });

    expect(await refusal()).not.toContain('--apply');
  });

  test('каталога данных нет — отказ, каталог не создан', async () => {
    const dbDir = tmp().file('опечатка');

    await expect(
      new DataDirGuard(dbDir, 'development').ensureReady(),
    ).rejects.toThrow(join(dbDir, PEOPLE));
    expect(readdirSync(tmp().path)).toEqual([]);
  });

  test('в отказе нет данных человека', async () => {
    write({ ...READY, [PEOPLE]: list(BROKEN) });

    const message = await refusal();

    expect(message).toBeString();
    expect(message).not.toContain(BROKEN.name);
    expect(message).not.toContain(BROKEN.telegramId);
  });

  test('люди и участники читаются — проходит; прочие файлы не проверяются', async () => {
    write({ ...READY, 'wish/wishes.json': '{ не json' });

    expect(await refusal('production')).toBeUndefined();
  });

  test('участников никого — проходит', async () => {
    write({ ...READY, [MEMBERS]: '[]' });

    expect(await refusal()).toBeUndefined();
  });

  test('тестовый мир (world.json) — отказ только в production', async () => {
    write({ ...READY, 'world.json': '{}' });

    expect(await refusal('development')).toBeUndefined();
    expect(await refusal('test')).toBeUndefined();
    const message = await refusal('production');
    expect(message).toContain('тестовый мир');
    expect(message).toContain(tmp().file('world.json'));
  });
});
