import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import { usersSource } from '../users-source';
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
const SERVICE = 'http://127.0.0.1:9';

const PERSON = {
  uuid: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Никита',
  telegramId: 123456789,
  createdAt: 1778676960000,
};
const OLD = { ...PERSON, roles: ['ADMIN'] };

/** Аудит каталога; `usersUrl` — люди в сервисе. */
const auditOf = (usersUrl?: string, dbDir = tmp.path) =>
  new DataDirAudit(dbDir, usersSource(dbDir, usersUrl));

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
  const findings = async (
    files: Readonly<Record<string, string>>,
    usersUrl?: string,
  ) => {
    writeFiles(files);
    const { ok, issues } = await auditOf(usersUrl).run();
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

    const { issues } = await auditOf().run();

    expect(issues).toEqual([
      {
        kind: 'old',
        file: USERS,
        count: 2,
        message: 'записей прежнего вида: 2',
      },
    ]);
  });

  test.each([
    {
      title: 'один номер Telegram у двоих',
      twin: { uuid: '550e8400-e29b-41d4-a716-446655440009' },
      message: 'номер Telegram — тот же, что у записи 0',
    },
    {
      title: 'один uuid у двоих',
      twin: { telegramId: 987654321 },
      message: 'uuid — тот же, что у записи 0',
    },
  ])('$title — ошибка без самого номера', async ({ twin, message }) => {
    const other = {
      ...PERSON,
      uuid: '550e8400-e29b-41d4-a716-446655440008',
      telegramId: 5,
    };
    writeFiles({
      [USERS]: people(PERSON, other, { ...PERSON, ...twin }),
      [MEMBERS]: '[]',
    });

    const { ok, issues } = await auditOf().run();

    expect(ok).toBe(false);
    expect(issues).toEqual([{ kind: 'twins', file: USERS, index: 2, message }]);
  });

  test('лишнее поле у человека — ошибка: open-users такой файл не читает', async () => {
    writeFiles({
      [USERS]: people({ ...PERSON, directChannel: 'open' }),
      [MEMBERS]: '[]',
    });

    expect((await auditOf().run()).issues).toEqual([
      {
        kind: 'invalid',
        file: USERS,
        index: 0,
        uuid: PERSON.uuid,
        message: 'лишние поля: directChannel',
      },
    ]);
  });

  test('записи не по схеме — по одной находке: ни лишних полей, ни двойников по пустому номеру', async () => {
    const { telegramId: _, ...numberless } = PERSON;
    writeFiles({
      [USERS]: people(
        { ...numberless, directChannel: 'open' },
        { ...numberless, uuid: '550e8400-e29b-41d4-a716-446655440008' },
      ),
      [MEMBERS]: '[]',
    });

    const { issues } = await auditOf().run();

    expect(issues.map(({ kind, index }) => `${kind} ${index}`)).toEqual([
      'invalid 0',
      'invalid 1',
    ]);
  });

  test.each<{ title: string; files: Readonly<Record<string, string>> }>([
    { title: 'нет', files: {} },
    { title: 'лежит прежний', files: { [USERS]: people(OLD) } },
  ])('люди в сервисе, файла людей $title — годен', async ({ files }) => {
    expect(await findings({ ...files, [MEMBERS]: '[]' }, SERVICE)).toEqual([]);
  });

  test('люди в сервисе — участники по-прежнему обязательны', async () => {
    expect(await findings({}, SERVICE)).toEqual([`missing ${MEMBERS}`]);
  });
});

describe('DataDirAudit', () => {
  test('валидная копия фикстур — 0 ошибок, по файлам число записей', async () => {
    copyFixtures();

    const report = await auditOf().run();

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

    const report = await auditOf().run();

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
    const report = await auditOf(undefined, tmp.file('опечатка')).run();

    expect(report.ok).toBe(false);
    expect(report.files.every((f) => f.missing && f.records === 0)).toBe(true);
    expect(report.issues).toEqual([
      {
        kind: 'missing',
        file: USERS,
        message: 'нет файла; люди в сервисе — задай USERS_URL',
      },
      { kind: 'missing', file: MEMBERS, message: 'нет файла' },
    ]);
  });

  describe('половины потоков', () => {
    const STREAMS = 'streams/stream-records.json';
    const STUDENTS = 'streams/student-records.json';
    const base = { createdAt: 1, updatedAt: 1, version: 0 };
    const HALF = {
      ...base,
      uuid: '550e8400-e29b-41d4-a716-446655440010',
      schoolId: '550e8400-e29b-41d4-a716-446655440011',
      moduleId: '550e8400-e29b-41d4-a716-446655440012',
      title: 'Алгоритмика',
      description: 'Поток',
      startDate: 1,
      contentSnapshot: [],
    };
    const STUDENT = {
      ...base,
      uuid: '550e8400-e29b-41d4-a716-446655440013',
      streamId: HALF.uuid,
      userId: PERSON.uuid,
      enrolledAt: 1,
      currentStepId: '550e8400-e29b-41d4-a716-446655440014',
      steps: [],
      stays: [],
    };
    /** Каталог людей и участников с этими файлами потоков. */
    const audited = async (files: Readonly<Record<string, unknown>>) => {
      writeFiles({
        [USERS]: JSON.stringify([PERSON]),
        [MEMBERS]: '[]',
        ...Object.fromEntries(
          Object.entries(files).map(([file, rows]) => [
            file,
            JSON.stringify(rows),
          ]),
        ),
      });
      const { files: read, issues } = await auditOf().run();
      const halves = read.filter(({ file }) =>
        [STREAMS, STUDENTS].includes(file),
      );
      return { halves, issues };
    };
    const NONE = [
      { file: STREAMS, missing: true, records: 0 },
      { file: STUDENTS, missing: true, records: 0 },
    ];

    test('потоков ещё не было — файлов нет, это не ошибка', async () => {
      expect(await audited({})).toEqual({ halves: NONE, issues: [] });
    });

    test('на месте — читаются своей схемой, число записей названо', async () => {
      expect(
        await audited({ [STREAMS]: [HALF], [STUDENTS]: [STUDENT, STUDENT] }),
      ).toEqual({
        halves: [
          { file: STREAMS, missing: false, records: 1 },
          { file: STUDENTS, missing: false, records: 2 },
        ],
        issues: [],
      });
    });

    test('испорченная запись — ошибка с её местом', async () => {
      const { stays: _, ...broken } = STUDENT;
      const { issues } = await audited({
        [STREAMS]: [{ ...HALF, title: 5 }],
        [STUDENTS]: [STUDENT, broken],
      });

      expect(
        issues.map(({ kind, file, index }) => [kind, file, index]),
      ).toEqual([
        ['invalid', STREAMS, 0],
        ['invalid', STUDENTS, 1],
      ]);
    });

    // Прежние файлы на проде лежат рядом с половинами, пока их не удалят: в них
    // есть и поля, которых схема больше не знает.
    test('прежние файлы целиком лежат рядом или уже удалены — ошибок нет', async () => {
      const current = { [STREAMS]: [HALF], [STUDENTS]: [STUDENT] };
      const { stays: _, ...student } = STUDENT;
      const old = {
        'streams/streams.json': [
          {
            ...HALF,
            mentorId: PERSON.uuid,
            status: 'completed',
            completedAt: 1,
            launchedBy: PERSON.uuid,
            completedBy: PERSON.uuid,
          },
        ],
        'streams/students.json': [{ ...student, status: 'active' }],
      };

      expect((await audited({ ...current, ...old })).issues).toEqual([]);
      rmSync(tmp.file('streams'), { recursive: true });
      expect((await audited(current)).issues).toEqual([]);
    });

    test('отложенные откатом — не читаются: бот на них не работает', async () => {
      const aside = 'streams/student-records.2026-12-28T10-00-00-000Z.json';
      expect(await audited({ [aside]: 'что угодно' })).toEqual({
        halves: NONE,
        issues: [],
      });
    });
  });

  test('записи в целях студентов — вторым файлом отметок: читается той же схемой', async () => {
    const GOAL_REPORTS = 'streams/student-goal-reports.json';
    const report = {
      uuid: '550e8400-e29b-41d4-a716-446655440015',
      createdAt: 1,
      updatedAt: 1,
      version: 0,
      studentId: '550e8400-e29b-41d4-a716-446655440013',
      streamId: '550e8400-e29b-41d4-a716-446655440010',
      goalId: '550e8400-e29b-41d4-a716-446655440016',
      day: '2026-12-30',
      kind: 'studentDay',
      report: { status: 'sent' },
    };
    const { goalId: _, ...broken } = report;
    writeFiles({
      [USERS]: JSON.stringify([PERSON]),
      [MEMBERS]: '[]',
      [GOAL_REPORTS]: JSON.stringify([report, broken]),
    });

    const { files, issues } = await auditOf().run();

    expect(files).toContainEqual({
      file: GOAL_REPORTS,
      missing: false,
      records: 2,
    });
    expect(issues).toMatchObject([
      { kind: 'invalid', file: GOAL_REPORTS, index: 1 },
    ]);
  });

  test('не бросает на испорченном JSON: файл целиком — одна ошибка', async () => {
    copyFixtures();
    writeFileSync(tmp.file('wish/wishes.json'), '{ не json');

    const report = await auditOf().run();

    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => i.file)).toEqual(['wish/wishes.json']);
  });

  test('ничего не пишет', async () => {
    copyFixtures();
    const before = readFileSync(tmp.file('users/users.json'), 'utf8');

    await auditOf().run();

    expect(readFileSync(tmp.file('users/users.json'), 'utf8')).toBe(before);
  });
});
