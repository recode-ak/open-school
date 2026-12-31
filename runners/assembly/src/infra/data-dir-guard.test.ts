import { describe, expect, test } from 'bun:test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AppMode } from 'dmg-core/app';
import { useTempDir } from 'dmg-core/testing';
import { usersSource } from '../users-source';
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
const refusal = (mode: AppMode = 'development', usersUrl?: string) =>
  new DataDirGuard(tmp().path, mode, usersSource(tmp().path, usersUrl))
    .ensureReady()
    .then(
      () => undefined,
      (error: Error) => error.message,
    );

const OLD_TASKS = 'task/tasks.json';
const TASKS_MOVED = 'task/moved-to-polis.json';

describe('DataDirGuard: задачи в polis', () => {
  const TASK = { uuid: PERSON.uuid, status: 'closed' };

  test('прежние задачи есть, отметки о переносе нет — отказ с путём к порядку, каталог прежний', async () => {
    write({ ...READY, [OLD_TASKS]: list(TASK) });
    const before = contents();

    const message = await refusal('production');

    expect(message).toContain('перенос задач не закончен');
    expect(message).toContain(tmp().file(TASKS_MOVED));
    expect(message).toContain('задач — 1');
    expect(message).toContain('git show v0.43.1:docs/guides/ops/tasks-move.md');
    expect(contents()).toEqual(before);
  });

  test('прежние задачи не читаются — тоже отказ: были ли они, не сказать', async () => {
    write({ ...READY, [OLD_TASKS]: '[{' });

    expect(await refusal('production')).toContain('не читается');
  });

  test.each<{ title: string; files: Files }>([
    { title: 'новая установка: задач не было', files: {} },
    { title: 'прежний файл пуст', files: { [OLD_TASKS]: '[]' } },
    {
      title: 'перенос сделан',
      files: { [OLD_TASKS]: list(TASK), [TASKS_MOVED]: '{}' },
    },
  ])('$title — стартует', async ({ files }) => {
    write({ ...READY, ...files });

    expect(await refusal('production')).toBeUndefined();
  });

  test('не production — стартует: скрипты работают и без отметки', async () => {
    write({ ...READY, [OLD_TASKS]: list(TASK) });

    expect(await refusal('development')).toBeUndefined();
  });
});

describe('DataDirGuard: отзывы и анкеты в polis', () => {
  const WINDOWS = 'peer-review/campaigns.json';
  const REVIEWS = 'peer-review/reviews.json';
  const QUESTIONNAIRES = 'questionnaires/questionnaires.json';
  const MOVED = 'peer-review/rounds-moved.json';
  const RECORD = { uuid: PERSON.uuid, text: 'слова человека' };
  const MARK = JSON.stringify({
    ...{ at: 1798700000000, polisUrl: 'http://127.0.0.1:4530' },
    numbers: { rounds: 1, reviews: 1, questionnaires: 0, answers: 0 },
  });

  test.each([
    [WINDOWS, 'окон отзывов — 1'],
    [REVIEWS, 'отзывов — 1'],
    [QUESTIONNAIRES, 'анкет — 1'],
  ])(
    '%s не пуст, отметки нет — отказ с путём к порядку, каталог прежний',
    async (file, count) => {
      write({ ...READY, [file]: list(RECORD) });
      const before = contents();

      const message = await refusal('production');

      expect(message).toContain('перенос отзывов и анкет не закончен');
      expect(message).toContain(count);
      expect(message).toContain(tmp().file(file));
      expect(message).toContain(tmp().file(MOVED));
      expect(message).toContain('docs/guides/ops/rounds-move.md');
      expect(message).not.toContain(RECORD.text);
      expect(contents()).toEqual(before);
    },
  );

  test('прежние записи не читаются — тоже отказ: были ли они, не сказать', async () => {
    write({ ...READY, [WINDOWS]: '[]', [REVIEWS]: '[{' });

    expect(await refusal('production')).toContain('не читается');
  });

  test('отметка битая — отказ: по её мигу сверяют закрытые отзывы', async () => {
    write({ ...READY, [REVIEWS]: list(RECORD), [MOVED]: '{}' });

    expect(await refusal('production')).toContain(
      `отметка о переносе не читается: ${tmp().file(MOVED)}`,
    );
  });

  test.each<{ title: string; files: Files }>([
    { title: 'новая установка: записей не было', files: {} },
    {
      title: 'прежние файлы пусты',
      files: { [WINDOWS]: '[]', [REVIEWS]: '[]', [QUESTIONNAIRES]: '[]' },
    },
    {
      title: 'перенос сделан',
      files: { [REVIEWS]: list(RECORD), [MOVED]: MARK },
    },
  ])('$title — стартует', async ({ files }) => {
    write({ ...READY, ...files });

    expect(await refusal('production')).toBeUndefined();
  });

  test('не production — стартует: скрипты работают и без отметки', async () => {
    write({ ...READY, [REVIEWS]: list(RECORD) });

    expect(await refusal('development')).toBeUndefined();
  });
});

// Прежние файлы потоков целиком на проде ещё лежат рядом с половинами: школа их
// не читает, и стартует она и с ними, и после их удаления.
describe('DataDirGuard: прежние файлы потоков', () => {
  const HALVES: Files = {
    'streams/stream-records.json': '[]',
    'streams/student-records.json': '[]',
  };
  const OLD: Files = {
    'streams/streams.json': list({ uuid: PERSON.uuid }),
    'streams/students.json': list({ uuid: PERSON.uuid }),
  };

  test.each<{ title: string; files: Files }>([
    { title: 'лежат рядом с половинами', files: { ...HALVES, ...OLD } },
    { title: 'удалены', files: HALVES },
  ])('$title — стартует в production, каталог прежний', async ({ files }) => {
    write({ ...READY, ...files });
    const before = contents();

    expect(await refusal('production')).toBeUndefined();
    expect(contents()).toEqual(before);
  });
});

describe('DataDirGuard', () => {
  test.each<{ title: string; files: Files; file: string; says: string[] }>([
    {
      title: 'файла людей нет',
      files: { [MEMBERS]: '[]' },
      file: PEOPLE,
      says: [
        'нет файла людей',
        'Проверь DB_DIR',
        'USERS_URL',
        'backup.md',
        'README.md',
      ],
    },
    {
      title: 'один номер у двоих',
      files: {
        ...READY,
        [PEOPLE]: list(PERSON, { ...PERSON, uuid: BROKEN.uuid }),
      },
      file: PEOPLE,
      says: ['в файле людей', 'запись 1', 'номер Telegram', 'записи 0'],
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
        'в файле людей',
        'прежнего вида — 2: их принимает сервис людей',
        'docs/guides/ops/users-move.md',
      ],
    },
    {
      title:
        'ключ admin без roles — вид, который ни одна версия не писала в прод',
      files: { ...READY, [PEOPLE]: list(PERSON, { ...PERSON, admin: true }) },
      file: PEOPLE,
      says: ['прежнего вида — 1', 'docs/guides/ops/users-move.md'],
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

  test('людей уже перенесли, а USERS_URL не задан — на лист переезда, а не к снимку', async () => {
    write({ [MEMBERS]: '[]', 'users/users-v0.31.0.json': list(OLD) });

    const message = await refusal();

    expect(message).toContain('задай USERS_URL');
    expect(message).toContain('снимок не восстанавливать');
    expect(message).toContain('docs/guides/ops/users-move.md, «Где мы»');
    expect(message).not.toContain('backup.md');
  });

  test('люди в сервисе — файл людей не нужен, участники и запрет тестового мира прежние', async () => {
    const service = 'http://127.0.0.1:9';

    expect(await refusal('production', service)).toContain(MEMBERS);
    write({ [MEMBERS]: '[]' });
    expect(await refusal('production', service)).toBeUndefined();
    write({ 'world.json': '{}' });
    expect(await refusal('production', service)).toContain('тестовый мир');
  });

  // Имя файла говорит, пройдена ли граница переезда: поработай бот раньше неё,
  // возврат к прежней версии потерял бы новых людей.
  test.each([
    ['участники остались от прошлой попытки', { [MEMBERS]: list(MEMBER) }],
    ['участников ещё нет', {}],
  ])(
    'люди в сервисе, а прежний файл на месте, %s — отказ на лист переезда',
    async (_, files) => {
      write({ ...files, [PEOPLE]: list(OLD, OLD) });
      const before = contents();

      const message = await refusal('production', 'http://127.0.0.1:9');

      expect(message).toContain('переезд людей не закончен');
      expect(message).toContain(tmp().file(PEOPLE));
      expect(message).toContain('прежнего вида — 2');
      expect(message).toContain('docs/guides/ops/users-move.md, «Где мы»');
      expect(message).not.toContain('backup.md');
      expect(message).not.toContain(PERSON.name);
      expect(contents()).toEqual(before);
    },
  );

  test('люди в сервисе, а файл людей на месте и не читается — чей он, не сказать: отказ', async () => {
    write({ [MEMBERS]: list(MEMBER), [PEOPLE]: '[{' });

    const message = await refusal('production', 'http://127.0.0.1:9');

    expect(message).toContain('переезд людей не закончен');
    expect(message).toContain(`${tmp().file(PEOPLE)} не читается`);
    expect(message).toContain('docs/guides/ops/users-move.md, «Где мы»');
  });

  test('люди в сервисе, рядом свой файл людей нового вида — проходит', async () => {
    write(READY);

    expect(await refusal('production', 'http://127.0.0.1:9')).toBeUndefined();
  });

  test('каталога данных нет — отказ, каталог не создан', async () => {
    const dbDir = tmp().file('опечатка');

    await expect(
      new DataDirGuard(
        dbDir,
        'development',
        usersSource(dbDir, undefined),
      ).ensureReady(),
    ).rejects.toThrow(join(dbDir, PEOPLE));
    expect(readdirSync(tmp().path)).toEqual([]);
  });

  test('в отказе нет данных человека', async () => {
    write({ ...READY, [PEOPLE]: list(BROKEN) });

    const message = await refusal();

    expect(message).toBeString();
    expect(message).not.toContain(BROKEN.name);
    expect(message).not.toContain(BROKEN.telegramId);

    write({ [PEOPLE]: list(PERSON, { ...PERSON, uuid: BROKEN.uuid }) });
    expect(await refusal()).not.toContain(String(PERSON.telegramId));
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
