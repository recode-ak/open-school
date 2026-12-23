import { describe, expect, test } from 'bun:test';
import { chmodSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { DataDirAudit } from './data-dir-audit';
import { UserSplit } from './user-split';
import type { SplitDirection, SplitIssue } from './user-split.types';

const tmp = useTempDir('user-split-');

const USERS = 'users/users.json';
const MEMBERS = 'members/members.json';
/** Снимок до переноса — вне каталога данных. */
const SNAPSHOT = 'snapshot';
const DATA = 'data';

const id = testUuid;
const T1 = 1778676960000;
const T2 = 1790200134984;

type Row = Readonly<Record<string, unknown>>;

/** Общие поля записи человека, как лежат в файле. */
const person = (n: number, more: Row = {}): Row => ({
  uuid: id(n),
  name: `Человек ${n}`,
  telegramId: 1000 + n,
  ...more,
});
const dates = { createdAt: T1, updatedAt: T2, version: 3 };

const dbDir = () => tmp().file(DATA);
const text = (rows: unknown) => JSON.stringify(rows, undefined, 2);
const put = (file: string, content: unknown, dir = DATA) =>
  Bun.write(
    tmp().file(dir, file),
    typeof content === 'string' ? content : text(content),
  );
const stored = (file: string) => readFileSync(join(dbDir(), file), 'utf8');
const rowsOf = (file: string): Record<string, unknown>[] =>
  JSON.parse(stored(file));

/** Порча «сразу после записи»: синхронно, до сверки. */
const writeNow = (file: string, content: unknown) =>
  writeFileSync(
    join(dbDir(), file),
    typeof content === 'string' ? content : text(content),
  );

/** Всё содержимое каталога данных: путь → текст. */
const contents = () =>
  Object.fromEntries(
    readdirSync(dbDir(), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((path) => [path, readFileSync(path, 'utf8')]),
  );

const silent = () => {};

/** Предпросмотр и запись в сторону `direction`, как у скрипта после «да». */
const move = async (
  direction: SplitDirection,
  written: (file: string) => void = silent,
) => {
  const split = UserSplit.at(dbDir());
  const seen = await split.preview(direction);
  return direction === 'forward'
    ? split.apply(seen, written)
    : split.rollback(seen, written);
};

/** Помеха строкой целиком: по ней оператор решает, что делать, — сверяется литералом. */
const lines = (issues: readonly SplitIssue[]) =>
  issues.map(({ file, record, field, problem }) =>
    [file, record, field, problem]
      .filter((part) => part !== undefined)
      .join(' | '),
  );

/** Прежние записи: все сочетания ролей, лички и полей, которых может не быть. */
const OLD: readonly Row[] = [
  person(1, { roles: ['ADMIN', 'AUTHOR'], ...dates, directChannel: 'blocked' }),
  person(2, {
    roles: ['GUEST', 'ADMIN'],
    ...dates,
    nick: 'second',
    timeZone: 'Asia/Oral',
    nameSource: 'given',
    directChannel: 'open',
  }),
  person(3, {
    roles: ['SUBSCRIBER', 'AUTHOR'],
    createdAt: T1,
    directChannel: 'blocked',
  }),
  {
    ...person(4),
    name: '  Имя с краями ',
    roles: ['GUEST'],
    directChannel: 'blocked',
    ...dates,
  },
  person(5, { roles: ['SUBSCRIBER'], directChannel: 'open', ...dates }),
  person(6, { roles: ['MENTOR'], ...dates }),
  person(7, { roles: ['GUEST'], ...dates }),
  person(8, { roles: ['AUTHOR'], ...dates }),
  person(9, { roles: ['GUEST', 'ADMIN'], ...dates }),
];

const NEW: readonly Row[] = [
  person(1, dates),
  person(2, {
    ...dates,
    nick: 'second',
    timeZone: 'Asia/Oral',
    nameSource: 'given',
  }),
  person(3, { createdAt: T1 }),
  { ...person(4), name: '  Имя с краями ', ...dates },
  person(5, dates),
  person(6, dates),
  person(7, dates),
  person(8, dates),
  person(9, dates),
];

const member = (n: number, roles: string[], more: Row = {}): Row => ({
  uuid: id(n),
  createdAt: T1,
  updatedAt: T2,
  version: 0,
  roles,
  ...more,
});

const NEW_MEMBERS: readonly Row[] = [
  member(1, ['MODERATOR', 'AUTHOR'], { directChannel: 'blocked' }),
  member(2, ['MODERATOR'], { directChannel: 'open' }),
  { ...member(3, ['AUTHOR'], { directChannel: 'blocked' }), updatedAt: T1 },
  member(4, [], { directChannel: 'blocked' }),
  member(5, [], { directChannel: 'open' }),
  member(8, ['AUTHOR']),
  member(9, ['MODERATOR']),
];

describe('UserSplit: перенос', () => {
  test('все сочетания — оба файла байт в байт, порядок людей; каталог годен', async () => {
    await put(USERS, OLD);
    const written: string[] = [];

    const outcome = await move('forward', (file) => written.push(file));

    expect(outcome).toEqual({ kind: 'done' });
    expect(stored(USERS)).toBe(text(NEW));
    expect(stored(MEMBERS)).toBe(text(NEW_MEMBERS));
    expect(written).toEqual([MEMBERS, USERS]);
    expect((await new DataDirAudit(dbDir()).run()).issues).toEqual([]);
  });

  test('ни ролей, ни лички — участников пустой список', async () => {
    await put(USERS, [person(1, { roles: ['GUEST'], ...dates })]);

    expect(await move('forward')).toEqual({ kind: 'done' });
    expect(stored(MEMBERS)).toBe('[]');
  });

  test('повтор — нечего, оба файла те же', async () => {
    await put(USERS, OLD);
    await move('forward');
    const before = contents();

    expect(await move('forward')).toEqual({ kind: 'nothing' });
    expect(contents()).toEqual(before);
  });

  test.each([
    ['от прошлого переноса', text([member(7, ['AUTHOR']), ...NEW_MEMBERS])],
    ['битый', '[{ "uuid"'],
  ])(
    'участники уже лежат, %s, люди прежние — файл заменён, снятый автор роль не вернул',
    async (_, lying) => {
      await put(USERS, OLD);
      await put(MEMBERS, lying);

      expect(await move('forward')).toEqual({ kind: 'done' });
      expect(stored(MEMBERS)).toBe(text(NEW_MEMBERS));
    },
  );
});

describe('UserSplit: обратный перенос', () => {
  test('права и личка — в записях людей, пишется только их файл', async () => {
    await put(USERS, [
      ...NEW.slice(0, 6),
      person(7, dates),
      person(8, dates),
      person(9, dates),
      person(10, dates),
    ]);
    const members = [
      ...NEW_MEMBERS.slice(0, 5),
      member(7, ['MODERATOR']),
      member(8, []),
      member(9, ['AUTHOR'], { directChannel: 'open' }),
      member(20, ['AUTHOR']),
    ];
    await put(MEMBERS, members);
    const written: string[] = [];
    const { summary } = await UserSplit.at(dbDir()).preview('back');

    const outcome = await move('back', (file) => written.push(file));

    expect(summary?.orphans).toEqual([id(20)]);
    expect(outcome).toEqual({ kind: 'done' });
    expect(written).toEqual([USERS]);
    expect(stored(MEMBERS)).toBe(text(members));
    const old = (
      n: number,
      roles: string[],
      more: Row = {},
      own: Row = dates,
    ) => person(n, { ...own, roles, ...more });
    expect(stored(USERS)).toBe(
      text([
        old(1, ['ADMIN', 'AUTHOR'], { directChannel: 'blocked' }),
        old(
          2,
          ['ADMIN'],
          { directChannel: 'open' },
          {
            ...dates,
            nick: 'second',
            timeZone: 'Asia/Oral',
            nameSource: 'given',
          },
        ),
        old(3, ['AUTHOR'], { directChannel: 'blocked' }, { createdAt: T1 }),
        {
          ...old(4, ['GUEST'], { directChannel: 'blocked' }),
          name: '  Имя с краями ',
        },
        old(5, ['GUEST'], { directChannel: 'open' }),
        old(6, ['GUEST']),
        old(7, ['ADMIN']),
        old(8, ['GUEST']),
        old(9, ['AUTHOR'], { directChannel: 'open' }),
        old(10, ['GUEST']),
      ]),
    );
  });

  test('повтор — нечего; затем снова перенос — по записям людей', async () => {
    await put(USERS, OLD);
    await move('forward');
    await move('back');
    const before = contents();

    expect(await move('back')).toEqual({ kind: 'nothing' });
    expect(contents()).toEqual(before);
    expect(await move('forward')).toEqual({ kind: 'done' });
    expect(rowsOf(MEMBERS)).toEqual([...NEW_MEMBERS]);
  });
});

describe('UserSplit: помеха — не пишется ничего', () => {
  type Case = {
    readonly title: string;
    readonly direction: SplitDirection;
    readonly users?: unknown;
    readonly members?: unknown;
    readonly world?: true;
    readonly found: readonly string[];
  };
  const old = (n: number, more: Row = {}) =>
    person(n, { ...dates, roles: ['GUEST'], ...more });
  const fresh = (n: number, more: Row = {}) => person(n, { ...dates, ...more });
  const { uuid: _, ...nameless } = old(2);
  const { uuid: __, ...another } = old(3);
  const mixture = (counts: string) =>
    `${USERS} | прежние и новые записи вперемешку (${counts}): верни снимок`;
  const unknown = (n: number, field: string) =>
    `${USERS} | ${id(n)} | ${field} | неизвестное значение`;

  /** Своё у файла людей — одинаково в обе стороны. */
  const inBoth = (['forward', 'back'] as const).flatMap((direction): Case[] => [
    {
      title: 'файла людей нет',
      direction,
      members: [],
      found: [`${USERS} | нет файла`],
    },
    {
      title: 'люди — не JSON',
      direction,
      users: '[{ "name"',
      members: [],
      found: [`${USERS} | не читается: не JSON`],
    },
    {
      title: 'люди — не список',
      direction,
      users: {},
      members: [],
      found: [`${USERS} | не читается: не список записей`],
    },
    {
      title: 'в списке людей не запись',
      direction,
      users: [old(1), null],
      members: [],
      found: [`${USERS} | индекс 1 | это не запись`],
    },
    {
      title: 'людей ни одного',
      direction,
      users: [],
      members: [],
      found: [`${USERS} | ни одной записи`],
    },
    {
      title: 'uuid человека повторяется',
      direction,
      users: [old(1), old(2), old(1)],
      members: [],
      found: [`${USERS} | ${id(1)} | uuid | uuid повторяется`],
    },
    {
      title: 'у двоих нет uuid — не повтор друг друга',
      direction,
      users: [old(1), nameless, another],
      members: [],
      found: [
        `${USERS} | индекс 1 | uuid | не по схеме`,
        `${USERS} | индекс 2 | uuid | не по схеме`,
      ],
    },
    {
      title: 'прежние и новые вперемешку',
      direction,
      users: [old(1), fresh(2), old(3)],
      members: [],
      found: [
        mixture('прежних 2, новых 1, смешанных 0'),
        `${USERS} | ${id(2)} | roles | запись новая`,
      ],
    },
    {
      title: 'запись с roles и admin',
      direction,
      users: [old(1), old(2, { admin: true })],
      members: [],
      found: [
        mixture('прежних 1, новых 0, смешанных 1'),
        `${USERS} | ${id(2)} | admin | поле другого вида записи`,
      ],
    },
    {
      title: 'новая запись с личкой',
      direction,
      users: [fresh(1), fresh(2, { directChannel: 'open' })],
      members: [],
      found: [
        mixture('прежних 0, новых 1, смешанных 1'),
        `${USERS} | ${id(2)} | directChannel | поле другого вида записи`,
      ],
    },
    {
      title:
        'admin без roles у всех — промежуточный вид, права молча не теряются',
      direction,
      users: [fresh(1, { admin: true }), fresh(2, { admin: true })],
      members: [],
      found: [
        mixture('прежних 0, новых 0, смешанных 2'),
        `${USERS} | ${id(1)} | admin | поле другого вида записи`,
        `${USERS} | ${id(2)} | admin | поле другого вида записи`,
      ],
    },
    {
      title: 'смешанная запись единственная',
      direction,
      users: [old(1, { admin: true })],
      members: [],
      found: [
        mixture('прежних 0, новых 0, смешанных 1'),
        `${USERS} | ${id(1)} | admin | поле другого вида записи`,
      ],
    },
    {
      title: 'неизвестная роль',
      direction,
      users: [old(1), old(2, { roles: ['GUEST', 'OWNER'] })],
      members: [],
      found: [unknown(2, 'roles')],
    },
    {
      title: 'ролей пустой список',
      direction,
      users: [old(1, { roles: [] })],
      members: [],
      found: [unknown(1, 'roles')],
    },
    {
      title: 'роли не списком',
      direction,
      users: [old(1, { roles: 'ADMIN' })],
      members: [],
      found: [unknown(1, 'roles')],
    },
    {
      title: 'неизвестная личка',
      direction,
      users: [old(1, { directChannel: 'closed' })],
      members: [],
      found: [unknown(1, 'directChannel')],
    },
    {
      title: 'личка null',
      direction,
      users: [old(1, { directChannel: null })],
      members: [],
      found: [unknown(1, 'directChannel')],
    },
    {
      title: 'прежняя запись не по схеме',
      direction,
      users: [old(1, { telegramId: 'не число' })],
      members: [],
      found: [`${USERS} | ${id(1)} | telegramId | не по схеме`],
    },
    {
      title: 'новая запись не по схеме',
      direction,
      users: [fresh(1, { telegramId: 0 })],
      members: [],
      found: [`${USERS} | ${id(1)} | telegramId | не по схеме`],
    },
    {
      title: 'новые люди, файла участников нет',
      direction,
      users: [fresh(1)],
      found: [`${MEMBERS} | нет файла`],
    },
    {
      title: 'новые люди, участники — не список',
      direction,
      users: [fresh(1)],
      members: {},
      found: [`${MEMBERS} | не читается: не список записей`],
    },
    {
      title: 'новые люди, участники — не JSON',
      direction,
      users: [fresh(1)],
      members: '[{ "uuid"',
      found: [`${MEMBERS} | не читается: не JSON`],
    },
    {
      title: 'новые люди, участник не по схеме',
      direction,
      users: [fresh(1)],
      members: [member(1, ['ADMIN'])],
      found: [`${MEMBERS} | ${id(1)} | roles.0 | не по схеме`],
    },
    {
      title: 'новые люди, участник повторяется',
      direction,
      users: [fresh(1)],
      members: [member(1, []), member(1, ['AUTHOR'])],
      found: [`${MEMBERS} | ${id(1)} | uuid | uuid повторяется`],
    },
    ...[
      { title: 'первой в списке людей не запись', users: [null, old(1)], n: 0 },
      { title: 'в списке людей строка', users: [old(1), 'строка'], n: 1 },
      { title: 'в списке людей список', users: [old(1), []], n: 1 },
    ].map(({ title, users, n }) => ({
      title,
      direction,
      users,
      members: [],
      found: [`${USERS} | индекс ${n} | это не запись`],
    })),
    {
      title: 'прежних меньше, чем новых',
      direction,
      users: [old(1), fresh(2), fresh(3)],
      members: [],
      found: [
        mixture('прежних 1, новых 2, смешанных 0'),
        `${USERS} | ${id(1)} | roles | запись прежняя`,
      ],
    },
    {
      title: 'прежних и новых поровну — называются новые',
      direction,
      users: [old(1), fresh(2)],
      members: [],
      found: [
        mixture('прежних 1, новых 1, смешанных 0'),
        `${USERS} | ${id(2)} | roles | запись новая`,
      ],
    },
    {
      // Участник по такой записи годен: помеха — только у человека.
      title: 'прежняя запись автора не по схеме',
      direction,
      users: [old(1, { roles: ['AUTHOR'], telegramId: 'не число' })],
      members: [],
      found: [`${USERS} | ${id(1)} | telegramId | не по схеме`],
    },
  ]);

  test.each<Case>([
    ...inBoth,
    {
      title: 'тестовый мир',
      direction: 'forward',
      users: [old(1)],
      world: true,
      found: [
        'world.json | тестовый мир: в production новая версия не запустится',
      ],
    },
    {
      title: 'прежние люди, файла участников нет',
      direction: 'back',
      users: [old(1)],
      found: [`${MEMBERS} | нет файла`],
    },
  ])(
    '$direction: $title',
    async ({ direction, users, members, world, found }) => {
      await put('wish/wishes.json', '[]');
      if (users !== undefined) await put(USERS, users);
      if (members !== undefined) await put(MEMBERS, members);
      if (world) await put('world.json', '{}');
      const before = contents();

      const { blockers } = await UserSplit.at(dbDir()).preview(direction);
      const outcome = await move(direction);

      expect(lines(blockers)).toEqual([...found]);
      expect(outcome).toEqual({ kind: 'blocked', issues: blockers });
      expect(contents()).toEqual(before);
    },
  );

  test('обратно тестовый мир не мешает', async () => {
    await put(USERS, NEW);
    await put(MEMBERS, NEW_MEMBERS);
    await put('world.json', '{}');

    expect(await move('back')).toEqual({ kind: 'done' });
  });

  test('файл не прочесть (вместо него каталог) — помеха, а не «файла нет»', async () => {
    await put(join(USERS, 'inner.json'), '[]');

    const { blockers } = await UserSplit.at(dbDir()).preview('forward');

    expect(lines(blockers)).toEqual([`${USERS} | не читается: EISDIR`]);
  });
});

describe('UserSplit: файлы изменились после предпросмотра', () => {
  test.each([
    ['люди', USERS, 'forward', OLD.slice(1)],
    ['появились участники', MEMBERS, 'forward', '[]'],
    ['участники', MEMBERS, 'back', NEW_MEMBERS.slice(1)],
  ] as const)('%s — не записано', async (_, file, direction, content) => {
    await put(USERS, direction === 'forward' ? OLD : NEW);
    if (direction === 'back') await put(MEMBERS, NEW_MEMBERS);
    const split = UserSplit.at(dbDir());
    const seen = await split.preview(direction);
    await put(file, content);
    const before = contents();

    const outcome =
      direction === 'forward'
        ? await split.apply(seen, silent)
        : await split.rollback(seen, silent);

    expect(outcome).toEqual({ kind: 'changed' });
    expect(contents()).toEqual(before);
  });
});

describe('UserSplit: обрыв', () => {
  /** Обрыв сразу после записи файла: дальше процесс ничего не делает. */
  const cutAfter = (file: string) => (written: string) => {
    if (written === file) throw new Error('обрыв');
  };
  const cut = (direction: SplitDirection, file: string) =>
    expect(move(direction, cutAfter(file))).rejects.toThrow('обрыв');

  /** Каталог файла закрыт для записи: временный файл не создать. */
  const failing = async (dir: string, act: () => Promise<unknown>) => {
    chmodSync(join(dbDir(), dir), 0o555);
    try {
      await expect(act()).rejects.toThrow('EACCES');
    } finally {
      chmodSync(join(dbDir(), dir), 0o755);
    }
  };

  test('участники не записались — каталог прежний, повтор проходит', async () => {
    await put(USERS, OLD);
    await put(MEMBERS, '[]');
    const before = contents();

    await failing('members', () => move('forward'));

    expect(contents()).toEqual(before);
    expect(await move('forward')).toEqual({ kind: 'done' });
  });

  test('между файлами — люди прежние, каталог не годен, повтор проходит', async () => {
    await put(USERS, OLD);

    await cut('forward', MEMBERS);

    expect(stored(USERS)).toBe(text(OLD));
    const { issues } = await new DataDirAudit(dbDir()).run();
    expect(issues.map(({ kind }) => kind)).toEqual(['old']);
    expect(await move('forward')).toEqual({ kind: 'done' });
    expect(stored(USERS)).toBe(text(NEW));
    expect(stored(MEMBERS)).toBe(text(NEW_MEMBERS));
  });

  test('люди не записались — прежние целиком, повтор проходит', async () => {
    await put(USERS, OLD);

    await failing('users', () => move('forward'));

    expect(stored(USERS)).toBe(text(OLD));
    expect(await move('forward')).toEqual({ kind: 'done' });
  });

  test('до сверки — оба новые: повтору нечего, сверка со снимком сходится', async () => {
    await put(USERS, OLD);
    await put(USERS, OLD, SNAPSHOT);

    await cut('forward', USERS);

    expect(await move('forward')).toEqual({ kind: 'nothing' });
    expect(await UserSplit.at(dbDir()).verify(tmp().file(SNAPSHOT))).toEqual(
      [],
    );
  });

  test('обратный: до записи — люди новые, после — прежние целиком', async () => {
    await put(USERS, NEW);
    await put(MEMBERS, NEW_MEMBERS);

    await failing('users', () => move('back'));
    expect(stored(USERS)).toBe(text(NEW));

    await cut('back', USERS);
    expect(await move('back')).toEqual({ kind: 'nothing' });
  });

  test('остался временный файл записи — не мешает и не трогается', async () => {
    await put(USERS, OLD);
    await put(`${USERS}.1.x.tmp`, '[{ "uuid"');

    expect(await move('forward')).toEqual({ kind: 'done' });
    expect(stored(`${USERS}.1.x.tmp`)).toBe('[{ "uuid"');
  });
});

describe('UserSplit: сверка', () => {
  type Rows = Record<string, unknown>[];
  type Spoil = {
    readonly title: string;
    readonly spoil: (users: Rows, members: Rows) => void;
    /** Строка расхождения — одна: соседних порча не даёт. */
    readonly found: string;
  };
  const at = (rows: Rows, n: number) => {
    const row = rows.find(({ uuid }) => uuid === id(n));
    if (row === undefined) throw new Error(`нет записи ${n}`);
    return row;
  };
  const set =
    (file: string, n: number, field: string, value: unknown) =>
    (users: Rows, members: Rows) => {
      const row = at(file === USERS ? users : members, n);
      if (value === undefined) delete row[field];
      else row[field] = value;
    };
  const spoiled = (
    file: string,
    n: number,
    field: string,
    value: unknown,
  ): Spoil => ({
    title: `${file}: ${field} → ${JSON.stringify(value)}`,
    spoil: set(file, n, field, value),
    found: `${file} | ${id(n)} | ${field} | не то, что до переноса`,
  });
  const reordered = (file: string): string =>
    `${file} | порядок записей | не как до переноса`;
  const missing = (file: string, n: number): string =>
    `${file} | ${id(n)} | uuid | запись пропала`;
  const extra = (file: string, n: number): string =>
    `${file} | ${id(n)} | uuid | лишняя запись`;

  /** Порча, которую каждый файл по отдельности переживает: схема её не видит. */
  const AFTER_FORWARD: Spoil[] = [
    spoiled(USERS, 2, 'name', 'Другой'),
    spoiled(USERS, 4, 'name', 'Имя с краями'),
    spoiled(USERS, 2, 'telegramId', 5),
    spoiled(USERS, 2, 'nick', undefined),
    spoiled(USERS, 6, 'nick', 'lishniy'),
    spoiled(USERS, 2, 'timeZone', 'Europe/Moscow'),
    spoiled(USERS, 2, 'nameSource', 'default'),
    spoiled(USERS, 2, 'createdAt', T1 + 1),
    spoiled(USERS, 2, 'updatedAt', T2 + 1),
    spoiled(USERS, 3, 'updatedAt', T1),
    spoiled(USERS, 2, 'version', 4),
    spoiled(USERS, 6, 'admin', true),
    spoiled(MEMBERS, 1, 'roles', ['AUTHOR']),
    spoiled(MEMBERS, 1, 'roles', ['MODERATOR']),
    spoiled(MEMBERS, 9, 'roles', []),
    spoiled(MEMBERS, 8, 'roles', ['MODERATOR']),
    spoiled(MEMBERS, 5, 'roles', ['AUTHOR']),
    spoiled(MEMBERS, 8, 'roles', ['AUTHOR', 'AUTHOR']),
    spoiled(MEMBERS, 1, 'directChannel', undefined),
    spoiled(MEMBERS, 1, 'directChannel', 'open'),
    spoiled(MEMBERS, 8, 'directChannel', 'open'),
    spoiled(MEMBERS, 1, 'createdAt', T1 + 1),
    spoiled(MEMBERS, 3, 'updatedAt', T2),
    spoiled(MEMBERS, 1, 'version', 1),
    spoiled(MEMBERS, 1, 'name', 'лишнее поле'),
    {
      title: 'порядок полей человека',
      spoil: (users) => {
        const { uuid, ...rest } = at(users, 6);
        users[5] = { ...rest, uuid };
      },
      found: `${USERS} | ${id(6)} | порядок полей | не как до переноса`,
    },
    {
      title: 'порядок людей',
      spoil: (users) => users.reverse(),
      found: reordered(USERS),
    },
    {
      title: 'порядок участников',
      spoil: (_, members) => members.reverse(),
      found: reordered(MEMBERS),
    },
    {
      title: 'человек пропал',
      spoil: (users) => users.splice(6, 1),
      found: missing(USERS, 7),
    },
    {
      title: 'человек лишний',
      spoil: (users) => users.push({ ...at(users, 7), uuid: id(30) }),
      found: extra(USERS, 30),
    },
    {
      title: 'человек записан дважды',
      spoil: (users) => users.push({ ...at(users, 7) }),
      found: reordered(USERS),
    },
    {
      title: 'участник пропал',
      spoil: (_, members) => members.splice(1, 1),
      found: missing(MEMBERS, 2),
    },
    {
      title: 'участник лишний',
      spoil: (_, members) => members.push({ ...member(7, []) }),
      found: extra(MEMBERS, 7),
    },
  ];

  test.each(AFTER_FORWARD)(
    'после переноса, $title — называет место, и со снимком тоже',
    async ({ spoil, found }) => {
      await put(USERS, OLD);
      await put(USERS, OLD, SNAPSHOT);
      const outcome = await move('forward', (file) => {
        if (file !== USERS) return;
        const users = rowsOf(USERS);
        const members = rowsOf(MEMBERS);
        spoil(users, members);
        writeNow(USERS, users);
        writeNow(MEMBERS, members);
      });

      if (outcome.kind !== 'mismatch') throw new Error(outcome.kind);
      expect(lines(outcome.issues)).toEqual([found]);
      const checked = await UserSplit.at(dbDir()).verify(tmp().file(SNAPSHOT));
      expect(lines(checked)).toContain(found);
    },
  );

  const AFTER_BACK: Spoil[] = [
    spoiled(USERS, 2, 'name', 'Другой'),
    spoiled(USERS, 2, 'roles', ['GUEST']),
    spoiled(USERS, 6, 'roles', ['ADMIN']),
    spoiled(USERS, 8, 'roles', ['GUEST']),
    spoiled(USERS, 6, 'roles', []),
    spoiled(USERS, 1, 'directChannel', 'open'),
    spoiled(USERS, 1, 'directChannel', undefined),
    spoiled(USERS, 1, 'admin', true),
    {
      title: 'порядок людей',
      spoil: (users) => users.reverse(),
      found: reordered(USERS),
    },
  ];

  test.each(AFTER_BACK)(
    'после обратного переноса, $title — называет место',
    async ({ spoil, found }) => {
      await put(USERS, NEW);
      await put(MEMBERS, NEW_MEMBERS);

      const outcome = await move('back', () => {
        const users = rowsOf(USERS);
        spoil(users, []);
        writeNow(USERS, users);
      });

      if (outcome.kind !== 'mismatch') throw new Error(outcome.kind);
      expect(lines(outcome.issues)).toEqual([found]);
    },
  );

  test('после записи файл не читается — сверка не сошлась', async () => {
    await put(USERS, OLD);

    const outcome = await move('forward', (file) => writeNow(file, '['));

    if (outcome.kind !== 'mismatch') throw new Error(outcome.kind);
    expect(lines(outcome.issues)).toEqual([
      `${USERS} | не читается: не JSON`,
      `${MEMBERS} | не читается: не JSON`,
    ]);
  });

  test('место перенесённых полей в записи не сверяется', async () => {
    await put(USERS, NEW);
    await put(MEMBERS, NEW_MEMBERS);
    await put(USERS, OLD, SNAPSHOT);
    /** Перенесённые поля — в начало записи. */
    const moveFirst = (rows: readonly Row[]) =>
      rows.map(({ roles, directChannel, ...rest }) => ({
        ...(roles === undefined ? {} : { roles }),
        ...(directChannel === undefined ? {} : { directChannel }),
        ...rest,
      }));

    expect(await UserSplit.at(dbDir()).verify(tmp().file(SNAPSHOT))).toEqual(
      [],
    );
    const outcome = await move('back', () =>
      writeNow(USERS, moveFirst(rowsOf(USERS))),
    );
    expect(outcome).toEqual({ kind: 'done' });
  });
});

describe('UserSplit.verify: каталог сам по себе', () => {
  test.each<{
    title: string;
    users: unknown;
    members?: unknown;
    found: readonly string[];
  }>([
    { title: 'сошлось', users: NEW, members: NEW_MEMBERS, found: [] },
    {
      title: 'записи прежние',
      users: OLD.slice(6, 8),
      members: [],
      found: [
        `${USERS} | ${id(7)} | roles | запись прежнего вида`,
        `${USERS} | ${id(8)} | roles | запись прежнего вида`,
      ],
    },
    {
      title: 'ключ admin без roles',
      users: [...NEW, person(10, { ...dates, admin: true })],
      members: NEW_MEMBERS,
      found: [`${USERS} | ${id(10)} | admin | запись прежнего вида`],
    },
    {
      title: 'нет файла участников',
      users: NEW,
      found: [`${MEMBERS} | нет файла`],
    },
    {
      title: 'участник без человека',
      users: NEW,
      members: [...NEW_MEMBERS, member(20, ['AUTHOR'])],
      found: [`${MEMBERS} | ${id(20)} | uuid | участник без человека`],
    },
    {
      title: 'человек не по схеме',
      users: [...NEW, person(10, { ...dates, telegramId: 0 })],
      members: NEW_MEMBERS,
      found: [`${USERS} | ${id(10)} | telegramId | не по схеме`],
    },
  ])('$title', async ({ users, members, found }) => {
    await put(USERS, users);
    if (members !== undefined) await put(MEMBERS, members);
    const before = contents();

    const issues = await UserSplit.at(dbDir()).verify();

    expect(lines(issues)).toEqual([...found]);
    expect(contents()).toEqual(before);
  });

  const NOT_OLD = 'сверять не с чем: в нём не прежние записи людей';

  test.each([
    ['его нет', undefined, 'нет файла'],
    ['он нового вида', NEW, NOT_OLD],
    ['он пуст', [], NOT_OLD],
    ['он не читается', '[', 'не читается: не JSON'],
  ])('снимок: %s — сверять не с чем, ошибка', async (_, snapshot, problem) => {
    await put(USERS, NEW);
    await put(MEMBERS, NEW_MEMBERS);
    if (snapshot !== undefined) await put(USERS, snapshot, SNAPSHOT);

    const issues = await UserSplit.at(dbDir()).verify(tmp().file(SNAPSHOT));

    expect(lines(issues)).toEqual([`снимок ${USERS} | ${problem}`]);
  });
});
