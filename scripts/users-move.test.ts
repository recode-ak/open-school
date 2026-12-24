import { describe, expect, test } from 'bun:test';
import {
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { testUuid, useTempDir } from 'dmg-core/testing';
import type { LapseScriptIo } from './lapse.types';
import { memoryIo } from './lapse-data.test-kit';
import { UsersMoveScript } from './users-move';
import {
  DONE,
  DRY,
  GUIDE,
  id,
  MEMBERS,
  member,
  person,
  type Row,
  T1,
  text,
  USERS,
  UsersMoveDir,
} from './users-move.test-kit';

// Команда `members` и общее у всех команд: вызов, разговор, запуск процессом.
// Все данные — временный каталог ОС и вымышленные люди: скрипт пишет права.
const tmp = useTempDir('users-move-');

/** Такие писали руками: школе годен, сервису нет. */
const NO_VERSION = '11111111-1111-1111-1111-111111111111';

const SCRIPT = join(import.meta.dir, 'users-move.ts');

const PEOPLE: readonly Row[] = [
  person(1, ['ADMIN', 'GUEST'], { directChannel: 'open' }),
  person(2, ['AUTHOR', 'SUBSCRIBER'], { directChannel: 'blocked' }),
  person(3, ['AUTHOR', 'ADMIN']),
  person(4, ['MENTOR']),
];
const COLLECTED: readonly Row[] = [
  member(1, ['MODERATOR'], { directChannel: 'open' }),
  member(2, ['AUTHOR'], { directChannel: 'blocked' }),
  member(3, ['MODERATOR', 'AUTHOR']),
  member(4, []),
];

const dbDir = () => tmp().file('data');
const dir = new UsersMoveDir(dbDir);
const put = (file: string, content: unknown) => dir.put(file, content);
const readRows = (file: string) => dir.rows(file);
const contents = () => dir.contents();

/** Запуск `members`. */
const run = (
  args: readonly string[] = [],
  answers: string[] = [],
  io: Partial<LapseScriptIo> = {},
) => dir.run(['members', ...args], answers, io);

const skip = (...people: number[]) => people.flatMap((n) => ['--skip', id(n)]);

describe('участники', () => {
  test('каждое сочетание ролей и лички — участник, порядок файла; users.json прежний', async () => {
    const names = ['GUEST', 'SUBSCRIBER', 'MENTOR', 'AUTHOR', 'ADMIN'];
    const channels = [
      {},
      { directChannel: 'open' },
      { directChannel: 'blocked' },
    ];
    // Права даёт только пара «автор, админ» — старшие биты сочетания.
    const rights = [[], ['AUTHOR'], ['MODERATOR'], ['MODERATOR', 'AUTHOR']];
    const cases = Array.from({ length: 31 }, (_, i) => i + 1).flatMap((mask) =>
      channels.map((channel) => ({ mask, channel })),
    );
    put(
      USERS,
      cases.map(({ mask, channel }, n) =>
        person(
          n,
          names.filter((_, bit) => mask & (1 << bit)),
          channel,
        ),
      ),
    );
    const before = contents()[join(dbDir(), USERS)];

    const { code } = await run(['--write'], ['да']);

    expect(code).toBe(0);
    expect(cases).toHaveLength(93);
    expect(readRows(MEMBERS)).toEqual(
      cases.map(({ mask, channel }, n) =>
        member(n, rights[mask >> 3] ?? [], channel),
      ),
    );
    expect(contents()[join(dbDir(), USERS)]).toBe(before);
  });

  test('без updatedAt — равен дню регистрации; роли пусты, ключа лички нет', async () => {
    const { updatedAt: _, ...old } = person(1, ['GUEST']);
    put(USERS, [old]);

    await run(['--write'], ['да']);

    expect(readFileSync(join(dbDir(), MEMBERS), 'utf8')).toBe(
      text([
        {
          uuid: id(1),
          createdAt: T1,
          updatedAt: T1,
          version: 0,
          roles: [],
        },
      ]),
    );
  });

  test('пропущенных нет ни среди участников, ни в числах', async () => {
    put(USERS, PEOPLE);

    const { code, out } = await run(
      [...skip(1, 4), '--write', ...skip(2)],
      ['да'],
    );

    expect(code).toBe(0);
    expect(out.slice(0, 11)).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Людей в файле: 4',
      `Пропуск ${id(1)}: роли — ADMIN, GUEST; личка — открыта; ссылок — 0`,
      `Пропуск ${id(4)}: роли — MENTOR; личка — неизвестна; ссылок — 0`,
      `Пропуск ${id(2)}: роли — AUTHOR, SUBSCRIBER; личка — закрыта; ссылок — 0`,
      'Участников будет: 1',
      'Модераторы: 1',
      `  ${id(3)}`,
      'Авторы: 1',
      `  ${id(3)}`,
      'Личка: закрыта — 0, открыта — 0, неизвестна — 1',
    ]);
    expect(readRows(MEMBERS)).toEqual([COLLECTED[2]]);
  });

  test('uuid у --skip заглавными и дважды — тот же человек, один раз', async () => {
    const uuid = testUuid(1, 'abcdef00');
    put(USERS, [person(1, ['GUEST'], { uuid }), person(2, ['GUEST'])]);

    const { code, out } = await run([
      '--skip',
      uuid.toUpperCase(),
      '--skip',
      uuid,
    ]);

    expect(code).toBe(0);
    expect(out.filter((line) => line.startsWith('Пропуск'))).toHaveLength(1);
    expect(out).toContain('Участников будет: 1');
  });
});

describe('предпросмотр', () => {
  test('числа и uuid; каталог прежний, вопроса нет', async () => {
    put(USERS, PEOPLE);
    const before = contents();

    const { code, out, err, asked } = await run();

    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect(asked).toEqual([]);
    expect(out).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Людей в файле: 4',
      'Участников будет: 4',
      'Модераторы: 2',
      `  ${id(1)}`,
      `  ${id(3)}`,
      'Авторы: 2',
      `  ${id(2)}`,
      `  ${id(3)}`,
      'Личка: закрыта — 1, открыта — 1, неизвестна — 2',
      DRY,
    ]);
    expect(contents()).toEqual(before);
  });

  test('ссылки не нужны — прочие файлы не читаются', async () => {
    put(USERS, PEOPLE);
    symlinkSync(tmp().file('нет-такого'), join(dbDir(), 'битая.json'));

    expect((await run()).code).toBe(0);
  });
});

describe('помеха — код 1, вопроса нет, каталог прежний', () => {
  type Case = {
    readonly title: string;
    readonly users?: unknown;
    /** Прочие файлы каталога. */
    readonly files?: Readonly<Record<string, unknown>>;
    readonly args?: readonly string[];
    /** Строки помех. */
    readonly says: readonly string[];
  };

  test.each<Case>([
    { title: 'файла нет', says: [`${USERS} — нет файла`] },
    {
      title: 'не JSON',
      users: '[{ "name": "Тайное',
      says: [`${USERS} — не JSON`],
    },
    { title: 'не список', users: '{}', says: [`${USERS} — не список записей`] },
    { title: 'пуст', users: '[]', says: [`${USERS} — ни одной записи`] },
    {
      title: 'записи не по схеме',
      users: [
        person(1, ['OWNER', 'OWNER2'], { telegramId: 'номер-строкой' }),
        person(2, []),
        person(3, 'ADMIN', { directChannel: null }),
        person(4, ['GUEST'], { telegramId: 0, createdAt: 'вчера' }),
        person(5, ['GUEST'], { telegramId: 7.5, updatedAt: null }),
        person(6, ['GUEST'], { uuid: 'тайный uuid' }),
        { name: 'Тайное имя' },
        null,
        'тайная строка',
        [],
      ],
      says: [
        `${USERS}: ${id(1)} — не по схеме: telegramId, roles`,
        `${USERS}: ${id(2)} — не по схеме: roles`,
        `${USERS}: ${id(3)} — не по схеме: roles, directChannel`,
        `${USERS}: ${id(4)} — не по схеме: telegramId, createdAt`,
        `${USERS}: ${id(5)} — не по схеме: telegramId, updatedAt`,
        `${USERS}: индекс 5 — не по схеме: uuid`,
        `${USERS}: индекс 6 — не по схеме: uuid, telegramId, roles, createdAt`,
        `${USERS}: индекс 7 — это не запись`,
        `${USERS}: индекс 8 — это не запись`,
        `${USERS}: индекс 9 — это не запись`,
      ],
    },
    {
      title: 'uuid у нескольких записей',
      users: [
        person(1, ['GUEST']),
        person(2, ['GUEST']),
        person(3, ['ADMIN'], { uuid: id(1) }),
      ],
      says: [`${USERS}: ${id(1)} — uuid у нескольких записей: индексы 0, 2`],
    },
    {
      title: 'номер у нескольких — с числом ссылок на каждого',
      users: [
        person(1, ['GUEST'], { telegramId: 777_000_555 }),
        person(2, ['GUEST']),
        person(3, ['AUTHOR'], { telegramId: 777_000_555 }),
      ],
      files: { 'streams/students.json': [{ userId: id(3) }, { by: id(3) }] },
      says: [
        `${USERS}: ${id(1)} — номер Telegram тот же, что у ${id(3)}; ссылок на запись — 0`,
        `${USERS}: ${id(3)} — номер Telegram тот же, что у ${id(1)}; ссылок на запись — 2 (streams — 2)`,
      ],
    },
    {
      title: 'пропускаемого нет; uuid негодный — без значения',
      users: PEOPLE,
      args: [...skip(9), '--skip', 'Тайное имя'],
      says: [`--skip ${id(9)} — такой записи нет`, '--skip № 2 — это не uuid'],
    },
    {
      title: 'на пропускаемого ссылаются — где бы ни лежало',
      users: PEOPLE,
      files: {
        'streams/students.json': [{ userId: id(4) }, { userId: id(4) }],
        'links/open-school-bot/a/b.json': id(4).toUpperCase(),
        'links/users/c.json': id(4),
        'незнакомый.txt': `след ${id(4)}`,
      },
      args: skip(4),
      says: [
        `--skip ${id(4)} — на него ссылаются: links/open-school-bot/a/b.json — 1, links/users/c.json — 1, streams/students.json — 2, незнакомый.txt — 1; убери его из --skip: переедет как все, с ролью`,
      ],
    },
    {
      title: 'members.json лежит и не читается',
      users: PEOPLE,
      files: { [MEMBERS]: '[' },
      says: [`${MEMBERS} — уже лежит и не читается: не JSON`],
    },
    {
      title: 'members.json — список не записей',
      users: PEOPLE,
      files: { [MEMBERS]: ['тайная строка'] },
      says: [`${MEMBERS} — уже лежит и не читается: индекс 0 — это не запись`],
    },
    {
      title: 'members.json лежит и другой',
      users: PEOPLE,
      files: {
        [MEMBERS]: [
          member(1, ['AUTHOR']),
          COLLECTED[1],
          { ...COLLECTED[2], extra: 'тайное' },
          member(7, []),
          { uuid: 'тайный uuid' },
        ],
      },
      says: [
        `${MEMBERS}: ${id(1)} — другие поля: roles, directChannel`,
        `${MEMBERS}: ${id(3)} — другие поля: extra`,
        `${MEMBERS}: ${id(4)} — записи нет`,
        `${MEMBERS}: ${id(7)} — лишняя запись`,
        `${MEMBERS}: индекс 4 — лишняя запись`,
      ],
    },
    {
      title: 'members.json: участник записан дважды',
      users: PEOPLE,
      files: { [MEMBERS]: [...COLLECTED, COLLECTED[0]] },
      says: [`${MEMBERS}: ${id(1)} — лишняя запись`],
    },
    {
      title: 'members.json: порядок другой',
      users: PEOPLE,
      files: { [MEMBERS]: COLLECTED.toReversed() },
      says: [`${MEMBERS} — порядок записей не как в ${USERS}`],
    },
    {
      title: 'несколько разом — названы все',
      users: [
        ...PEOPLE,
        person(5, ['OWNER']),
        person(6, ['GUEST'], { telegramId: 777_000_001 }),
      ],
      files: { 'streams/students.json': [id(4)], [MEMBERS]: '{}' },
      args: skip(4, 9),
      says: [
        `${USERS}: ${id(5)} — не по схеме: roles`,
        `${USERS}: ${id(1)} — номер Telegram тот же, что у ${id(6)}; ссылок на запись — 0`,
        `${USERS}: ${id(6)} — номер Telegram тот же, что у ${id(1)}; ссылок на запись — 0`,
        `--skip ${id(9)} — такой записи нет`,
        `--skip ${id(4)} — на него ссылаются: streams/students.json — 1; убери его из --skip: переедет как все, с ролью`,
        `${MEMBERS} — уже лежит и не читается: не список записей`,
      ],
    },
  ])('$title', async ({ users, files = {}, args = [], says }) => {
    mkdirSync(dbDir());
    if (users !== undefined) put(USERS, users);
    for (const [file, content] of Object.entries(files)) put(file, content);
    const before = contents();

    for (const mode of [[], ['--write']]) {
      const { code, out, err, asked } = await run([...args, ...mode], ['да']);

      expect(code).toBe(1);
      expect(asked).toEqual([]);
      expect(err).toEqual([
        `Помехи: ${says.length}. Ничего не записано, порядок — ${GUIDE}`,
        ...says.map((line) => `  ${line}`),
      ]);
      expect([...out, ...err].join('\n')).not.toMatch(
        /тайн|secret|OWNER|777|номер-строкой|вчера/i,
      );
    }
    expect(contents()).toEqual(before);
  });

  // Сервис отвергает такой uuid вместе со всем списком, а приём — и пропуск с ним.
  test.each<{ title: string; args: string[] }>([
    { title: 'переезжает', args: [] },
    { title: 'пропускается', args: ['--skip', NO_VERSION] },
  ])('uuid, которого не примет сервис, $title — назван', async ({ args }) => {
    put(USERS, [
      person(1, ['ADMIN'], { uuid: NO_VERSION }),
      person(2, ['GUEST'], { uuid: '22222222-2222-4222-7222-222222222222' }),
      // Нулевой и единичный — исключения сервиса.
      person(3, ['GUEST'], { uuid: '00000000-0000-0000-0000-000000000000' }),
      person(4, ['GUEST'], { uuid: 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF' }),
      person(5, ['GUEST'], { uuid: 'ABCDEF00-0000-8000-B000-00000000000A' }),
      person(6, ['GUEST'], { uuid: '66666666-0000-9000-8000-000000000006' }),
    ]);

    const { code, err } = await run(args);

    expect(code).toBe(1);
    const refused =
      'uuid без версии или варианта: сервис людей его не примет, и пропуск (--skip) с ним тоже';
    expect(err.slice(1)).toEqual([
      `  ${USERS}: ${NO_VERSION} — ${refused}`,
      `  ${USERS}: 22222222-2222-4222-7222-222222222222 — ${refused}`,
      `  ${USERS}: 66666666-0000-9000-8000-000000000006 — ${refused}`,
    ]);
  });

  test('при помехе видно, кого пропускают: роли, личка, число ссылок', async () => {
    put(USERS, PEOPLE);
    put('streams/students.json', [id(1), id(1)]);

    const { code, out } = await run(skip(1));

    expect(code).toBe(1);
    expect(out).toContain(
      `Пропуск ${id(1)}: роли — ADMIN, GUEST; личка — открыта; ссылок — 2`,
    );
    expect(out).toContain('Участников будет: 3');
    expect(out).not.toContain(DRY);
  });

  test('вместо файла каталог — «не открыть», а не «нет файла»', async () => {
    put(`${USERS}/x`, '');
    put(`${MEMBERS}/x`, '');

    expect((await run()).err.slice(1)).toEqual([
      `  ${USERS} — не открыть: EISDIR`,
      `  ${MEMBERS} — уже лежит и не читается: не открыть: EISDIR`,
    ]);
  });

  test('файл не прочесть при поиске ссылок — помеха, а не «ссылок — 0»', async () => {
    put(USERS, PEOPLE);
    mkdirSync(join(dbDir(), 'links'));
    symlinkSync(tmp().file('нет-такого'), join(dbDir(), 'links/x.json'));

    const { code, out, err } = await run(skip(4));

    expect(code).toBe(1);
    expect(err.slice(1)).toEqual([
      '  links/x.json — не прочесть при поиске ссылок: ENOENT',
    ]);
    expect(out).toContain(
      `Пропуск ${id(4)}: роли — MENTOR; личка — неизвестна; ссылок — не меньше 0`,
    );
  });

  test('ссылка на каталог обходится: и там человек назван — помеха', async () => {
    put(USERS, PEOPLE);
    mkdirSync(tmp().file('снаружи'));
    writeFileSync(tmp().file('снаружи', 'a.json'), id(4));
    symlinkSync(tmp().file('снаружи'), join(dbDir(), 'links'));

    const { code, err } = await run(skip(4));

    expect(code).toBe(1);
    expect(err.slice(1)).toEqual([
      expect.stringContaining('на него ссылаются: links/a.json — 1;'),
    ]);
  });

  test('ссылки по кругу — обход кончается, каталог считается один раз', async () => {
    put(USERS, PEOPLE);
    put('streams/students.json', [id(4)]);
    symlinkSync(dbDir(), join(dbDir(), 'streams/наверх'));
    symlinkSync(join(dbDir(), 'streams'), join(dbDir(), 'streams/сам'));

    const { out, err } = await run(skip(4));

    expect(out).toContain(
      `Пропуск ${id(4)}: роли — MENTOR; личка — неизвестна; ссылок — 1`,
    );
    expect(err).toHaveLength(2);
  });

  test('файл не прочесть, а номер у двоих — число ссылок тоже «не меньше»', async () => {
    put(USERS, [
      person(1, ['GUEST'], { telegramId: 777_000_555 }),
      person(2, ['GUEST'], { telegramId: 777_000_555 }),
    ]);
    symlinkSync(tmp().file('нет-такого'), join(dbDir(), 'x.json'));

    expect((await run()).err[1]).toEndWith('ссылок на запись — не меньше 0');
  });
});

describe('ссылки, которые не мешают', () => {
  test('журналы, снимки, фикстуры и сами файлы людей — не ссылки', async () => {
    put(USERS, PEOPLE);
    for (const dir of [
      'users',
      'members',
      'backup',
      'backup-adhoc',
      'oplog',
      'replay',
      'fixtures',
    ]) {
      put(`${dir}/deep/x.json`, id(4));
    }

    const { code, out } = await run(skip(4));

    expect(code).toBe(0);
    expect(out[2]).toEndWith('ссылок — 0');
  });

  test('пара с одним номером: запись без ссылок пропущена — помехи нет', async () => {
    put(USERS, [
      person(1, ['GUEST'], { telegramId: 777_000_555 }),
      person(3, ['AUTHOR'], { telegramId: 777_000_555 }),
    ]);
    put('streams/students.json', [id(3)]);

    const { code, out } = await run(skip(1));

    expect(code).toBe(0);
    expect(out).toContain('Участников будет: 1');
  });
});

describe('запись', () => {
  test('«да» — записано и сошлось; повтор — «уже собрано», без вопроса', async () => {
    put(USERS, PEOPLE);

    const { code, out, asked } = await run(['--write'], [' Да ']);

    expect(code).toBe(0);
    expect(asked).toEqual([
      `Записать участников (4) в ${dbDir()}? Бот остановлен, снимок снят? Напиши «да»: `,
    ]);
    expect(out.slice(-2)).toEqual([
      `Записано: ${MEMBERS}`,
      `Сошлось: участников — 4, ${USERS} прежний`,
    ]);
    expect(out).not.toContain(DRY);
    expect(readRows(MEMBERS)).toEqual(COLLECTED);

    const before = contents();
    for (const args of [[], ['--write']]) {
      const again = await run(args, ['да']);
      expect(again.code).toBe(0);
      expect(again.asked).toEqual([]);
      expect(again.out.at(-1)).toBe(DONE);
    }
    expect(contents()).toEqual(before);
  });

  test.each(['нет', '', 'д', null])(
    'ответ %p — ничего не записано, код 1',
    async (answer) => {
      put(USERS, PEOPLE);
      const before = contents();

      const { code, out, asked } = await run(
        ['--write'],
        answer === null ? [] : [answer],
      );

      expect(code).toBe(1);
      expect(asked).toHaveLength(1);
      expect(out.at(-1)).toBe('Ничего не записано');
      expect(contents()).toEqual(before);
    },
  );

  test.each([
    // Другие байты — уже не то, что видел оператор, пусть записи и те же.
    [USERS, `${text(PEOPLE)}\n`],
    [MEMBERS, '[]'],
  ])(
    'пока ждали ответа, изменился %s — не записано, код 1',
    async (file, content) => {
      put(USERS, PEOPLE);
      let changed = {};

      const { code, err } = await run(['--write'], [], {
        prompt: () => {
          put(file, content);
          changed = contents();
          return 'да';
        },
      });

      expect(code).toBe(1);
      expect(err).toEqual([
        `Ничего не записано: пока ждали ответа, изменился ${file} — бот не остановлен? Проверь pm2 status и начни заново`,
      ]);
      expect(contents()).toEqual(changed);
    },
  );

  test('запись сорвалась — код 1, users.json прежний, участников нет', async () => {
    put(USERS, PEOPLE);
    // Вместо каталога участников файл: писать некуда.
    put('members', 'x');
    const before = contents();

    const { code, err } = await run(['--write'], ['да']);

    expect(code).toBe(1);
    expect(err).toEqual([
      expect.stringMatching(/^Запись сорвалась: ./),
      `Файла ${MEMBERS} нет, ${USERS} прежний: устрани причину и повтори команду`,
    ]);
    expect(contents()).toEqual(before);
  });

  test.each<{ title: string; spoil: () => void; says: string }>([
    {
      title: 'участники на диске не те',
      spoil: () => put(MEMBERS, COLLECTED.slice(1)),
      says: `${MEMBERS}: ${id(1)} — записи нет`,
    },
    {
      title: 'файл участников пропал',
      spoil: () => rmSync(join(dbDir(), MEMBERS)),
      says: `${MEMBERS} — нет файла`,
    },
    {
      title: 'users.json изменился во время записи',
      spoil: () => put(USERS, PEOPLE.slice(1)),
      says: `${USERS} — изменился во время записи`,
    },
  ])('$title — код 1, бота не запускать', async ({ spoil, says }) => {
    put(USERS, PEOPLE);

    const { code, err } = await run(['--write'], ['да'], {
      log: (line) => {
        if (line === `Записано: ${MEMBERS}`) spoil();
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual([
      `Записано, но не сошлось: 1. Бота не запускать, порядок — ${GUIDE}`,
      `  ${says}`,
    ]);
  });
});

describe('неверный вызов — код 1, данные не читаются', () => {
  const script = 'bun run scripts/users-move.ts';
  const USAGE = [
    `Не понимаю вызов. Порядок — ${GUIDE}. Можно:`,
    `  DB_DIR=<каталог> ${script} members [--skip <uuid>]… [--write]`,
    `  DB_DIR=<каталог> USERS_URL=<адрес> ${script} copy [--write]`,
    `  DB_DIR=<каталог> ${script} back --bot <uuid> [--snapshot <файл>] [--skip <uuid>]… [--write]`,
  ];

  test.each([
    [[]],
    [['member']],
    [['--write']],
    [['toString']],
    [['members', '--apply']],
    [['members', '--bot', id(1)]],
    [['copy', '--skip', id(1)]],
    [['back']],
    [['back', '--bot']],
    [['back', '--bot', id(1), '--bot', id(2)]],
    [['back', '--bot', id(1), '--snapshot', 'a', '--snapshot', 'b']],
    [['members', '--skp', id(4)]],
    [['members', id(4)]],
    [['members', '--skip']],
    [['members', '--skip', '']],
    [['members', '--skip', '--write']],
    [['--write', 'members']],
  ])('%j — форма вызова', async (args) => {
    put(USERS, PEOPLE);
    const before = contents();
    const { io, out, err, asked } = memoryIo(['да']);

    expect(await UsersMoveScript.run(args, { DB_DIR: dbDir() }, io)).toBe(1);
    expect(out).toEqual([`Каталог данных: ${dbDir()}`]);
    expect(err).toEqual(USAGE);
    expect(asked).toEqual([]);
    expect(contents()).toEqual(before);
  });

  test('DB_DIR от текущего каталога — первой строкой полный путь', async () => {
    const { io, out } = memoryIo();

    await UsersMoveScript.run(['members'], { DB_DIR: 'нет-такого' }, io);

    expect(out).toEqual([
      `Каталог данных: ${join(process.cwd(), 'нет-такого')}`,
    ]);
  });

  test.each([undefined, ''])('DB_DIR %p', async (db) => {
    const { io, out, err } = memoryIo(['да']);

    expect(
      await UsersMoveScript.run(['members', '--write'], { DB_DIR: db }, io),
    ).toBe(1);
    expect(out).toEqual([]);
    expect(err).toEqual(['Не задан DB_DIR — каталог данных, полным путём']);
  });
});

describe('процессом', () => {
  const spawn = async (args: string[], db: string | undefined) => {
    const { DB_DIR: _, ...env } = process.env;
    const script = Bun.spawn([process.execPath, SCRIPT, ...args], {
      cwd: tmp().path,
      env: db === undefined ? env : { ...env, DB_DIR: db },
      stdin: new Blob(['да\n']),
      stdout: 'pipe',
      stderr: 'pipe',
      timeout: 15_000,
    });
    const [stdout, stderr, code] = await Promise.all([
      new Response(script.stdout).text(),
      new Response(script.stderr).text(),
      script.exited,
    ]);
    return { stdout, stderr, code };
  };

  test('DB_DIR, --write, «да» из ввода — записано, код 0', async () => {
    put(USERS, PEOPLE);

    const { stdout, code } = await spawn(['members', '--write'], dbDir());

    expect(code).toBe(0);
    expect(stdout.split('\n')[0]).toBe(`Каталог данных: ${dbDir()}`);
    expect(readRows(MEMBERS)).toEqual(COLLECTED);
  }, 20_000);

  // Умолчания `data` нет: запуск рядом с живым каталогом не должен его тронуть.
  test('без DB_DIR в каталоге со своим data/ — код 1, байты те же', async () => {
    put(USERS, PEOPLE);
    const before = contents();

    const { stderr, code } = await spawn(['members', '--write'], undefined);

    expect(code).toBe(1);
    expect(stderr).toContain('DB_DIR');
    expect(contents()).toEqual(before);
  }, 20_000);
});
