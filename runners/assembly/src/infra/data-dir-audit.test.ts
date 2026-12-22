import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import { DataDirAudit } from './data-dir-audit';

let tmp: TempDir;
beforeEach(() => {
  tmp = TempDir.create('data-dir-audit-');
});
afterEach(() => tmp.dispose());

/** Фикстуры от корня репо — тест не зависит от каталога запуска (гейт идёт из пакета). */
const FIXTURES = join(import.meta.dir, '../../../../data/fixtures');

/** Копия тестовых фикстур (генерат `seed:fixtures`, не в git), не живых данных. */
const copyFixtures = () => {
  for (const dir of [
    'users',
    'members',
    'courses',
    'wish',
    'questionnaires',
    'peer-review',
    'streams',
  ]) {
    cpSync(join(FIXTURES, dir), tmp.file(dir), { recursive: true });
  }
};

const USERS = 'users/users.json';
const MEMBERS = 'members/members.json';

const PERSON = {
  uuid: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Никита',
  telegramId: 123456789,
  createdAt: 1778676960000,
};
const OLD = { ...PERSON, roles: ['ADMIN'] };

/** Каталог с этими файлами: содержимое — текстом. */
const writeFiles = (files: Readonly<Record<string, string>>) => {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(tmp.file(file)), { recursive: true });
    writeFileSync(tmp.file(file), text);
  }
};

describe('DataDirAudit: годен ли каталог', () => {
  const people = (...rows: object[]) => JSON.stringify(rows);

  /** Находки каталога: вид и файл. */
  const findings = async (files: Readonly<Record<string, string>>) => {
    writeFiles(files);
    const { ok, issues } = await new DataDirAudit(tmp.path).run();
    expect(ok).toBe(issues.length === 0);
    return issues.map(({ kind, file }) => `${kind} ${file}`);
  };

  test('люди есть, участников никого, прочих файлов нет — годен', async () => {
    expect(
      await findings({ [USERS]: people(PERSON), [MEMBERS]: '[]' }),
    ).toEqual([]);
  });

  test.each<{
    title: string;
    files: Readonly<Record<string, string>>;
    found: string[];
  }>([
    {
      title: 'нет файла людей',
      files: { [MEMBERS]: '[]' },
      found: [`missing ${USERS}`],
    },
    {
      title: 'нет файла участников',
      files: { [USERS]: people(PERSON) },
      found: [`missing ${MEMBERS}`],
    },
    {
      title: 'людей ни одного',
      files: { [USERS]: '[]', [MEMBERS]: '[]' },
      found: [`empty ${USERS}`],
    },
    {
      title: 'битый JSON',
      files: { [USERS]: '[{ "name"', [MEMBERS]: '[]' },
      found: [`unreadable ${USERS}`],
    },
    {
      title: 'не список',
      files: { [USERS]: people(PERSON), [MEMBERS]: '{}' },
      found: [`unreadable ${MEMBERS}`],
    },
    {
      title: 'участник не по схеме',
      files: {
        [USERS]: people(PERSON),
        [MEMBERS]: people({ ...PERSON, roles: ['ADMIN'] }),
      },
      found: [`invalid ${MEMBERS}`],
    },
    {
      title: 'записи прежнего вида, участников нет — сначала записи',
      files: { [USERS]: people(OLD, PERSON, OLD) },
      found: [`old ${USERS}`, `missing ${MEMBERS}`],
    },
  ])('$title — ошибка', async ({ files, found }) => {
    expect(await findings(files)).toEqual(found);
  });

  test('прежние записи — одной находкой, с числом', async () => {
    writeFiles({ [USERS]: people(OLD, PERSON, OLD), [MEMBERS]: '[]' });

    const { issues } = await new DataDirAudit(tmp.path).run();

    expect(issues).toEqual([
      {
        kind: 'old',
        file: USERS,
        count: 2,
        message: 'записей прежнего вида: 2',
      },
    ]);
  });
});

describe('DataDirAudit', () => {
  test('валидная копия фикстур — 0 ошибок, по файлам число записей', async () => {
    copyFixtures();

    const report = await new DataDirAudit(tmp.path).run();

    expect(report.issues).toEqual([]);
    expect(report.ok).toBe(true);
    const lessons = report.files.find((f) => f.file === 'courses/lessons.json');
    const expected = (
      JSON.parse(
        readFileSync(tmp.file('courses/lessons.json'), 'utf8'),
      ) as unknown[]
    ).length;
    expect(lessons).toMatchObject({ missing: false, records: expected });
  });

  test('битая запись — «файл → индекс → uuid → сообщение», ok = false', async () => {
    copyFixtures();
    const path = tmp.file('users/users.json');
    const users = JSON.parse(readFileSync(path, 'utf8')) as Array<
      Record<string, unknown>
    >;
    const broken = users[1];
    if (!broken) throw new Error('в фикстуре нет второго пользователя');
    broken.telegramId = 'не число';
    writeFileSync(path, JSON.stringify(users));

    const report = await new DataDirAudit(tmp.path).run();

    expect(report.ok).toBe(false);
    expect(report.issues).toHaveLength(1);
    expect(report.issues[0]).toMatchObject({
      file: 'users/users.json',
      index: 1,
      uuid: broken.uuid,
    });
    expect(report.issues[0]?.message).toBeString();
    expect(report.issues[0]?.message.length).toBeGreaterThan(0);
  });

  test('каталога нет — все файлы missing, ошибка только об обязательных', async () => {
    const report = await new DataDirAudit(tmp.file('опечатка')).run();

    expect(report.ok).toBe(false);
    expect(report.files.every((f) => f.missing && f.records === 0)).toBe(true);
    expect(report.issues).toEqual([
      { kind: 'missing', file: USERS, message: 'нет файла' },
      { kind: 'missing', file: MEMBERS, message: 'нет файла' },
    ]);
  });

  test('не бросает на испорченном JSON: файл целиком — одна ошибка', async () => {
    copyFixtures();
    writeFileSync(tmp.file('wish/wishes.json'), '{ не json');

    const report = await new DataDirAudit(tmp.path).run();

    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => i.file)).toEqual(['wish/wishes.json']);
  });

  test('ничего не пишет', async () => {
    copyFixtures();
    const before = readFileSync(tmp.file('users/users.json'), 'utf8');

    await new DataDirAudit(tmp.path).run();

    expect(readFileSync(tmp.file('users/users.json'), 'utf8')).toBe(before);
  });
});
