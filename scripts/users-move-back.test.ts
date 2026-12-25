import { describe, expect, test } from 'bun:test';
import { rmSync, symlinkSync } from 'node:fs';
import { relative } from 'node:path';
import { useTempDir } from 'dmg-core/testing';
import type { LapseScriptIo } from './lapse.types';
import {
  COPY,
  DONE,
  DRY,
  GUIDE,
  id,
  MEMBERS,
  MOVED,
  member,
  PRIVATE,
  person,
  type Row,
  T1,
  T2,
  text,
  USERS,
  UsersMoveDir,
  view,
} from './users-move.test-kit';

// Команда `back`: файл людей для возврата на v0.31.0. Ошибка здесь — потерянные
// права, второй uuid у человека или бот, который не стартует.

const tmp = useTempDir('users-move-back-');
const dir = new UsersMoveDir(() => tmp().path);

/** Служебный бот прежней версии. */
const BOT = 90;
const BOT_ROW = person(BOT, ['ADMIN']);

/** Прежний файл, участники, люди сервиса. */
type Data = {
  readonly prior?: unknown;
  readonly members?: unknown;
  readonly people?: readonly object[];
};

/** Люди — копией школы. */
const put = ({ prior, members, people }: Data) => {
  if (prior !== undefined) dir.put(MOVED, prior);
  if (members !== undefined) dir.put(MEMBERS, members);
  if (people !== undefined) {
    dir.put(
      COPY,
      people.map((user) => ({ user, at: T2 })),
    );
  }
};

const OF_COPY =
  '  в копии нет тех, о ком школа не спрашивала, и правок, которых она не читала: они только в снимке сервиса';

const run = (
  args: readonly string[] = [],
  answers: string[] = [],
  io: Partial<LapseScriptIo> = {},
) => dir.run(['back', '--bot', id(BOT), ...args], answers, io);

const write = () => run(['--write'], ['да']);

const PRIOR = [
  person(1, ['ADMIN', 'GUEST'], { directChannel: 'open' }),
  BOT_ROW,
  person(2, ['SUBSCRIBER', 'AUTHOR'], { directChannel: 'blocked' }),
  person(3, ['GUEST'], { timeZone: 'Asia/Oral', nameSource: 'given' }),
];
const SAME: Data = {
  prior: PRIOR,
  members: [
    member(1, ['MODERATOR'], { directChannel: 'open' }),
    member(2, ['AUTHOR'], { directChannel: 'blocked' }),
    member(3, []),
  ],
  people: [
    view(1),
    view(2),
    view(3, { timeZone: 'Asia/Oral', nameSource: 'given' }),
  ],
};

test('перемен нет — записи прежние, байт в байт', async () => {
  put(SAME);
  const before = dir.contents();

  const { code } = await write();

  expect(code).toBe(0);
  expect(dir.contents()).toEqual({ ...before, [dir.file(USERS)]: text(PRIOR) });
});

test('предпросмотр: числа, uuid, имена полей; каталог прежний, вопроса нет', async () => {
  put({
    prior: [...PRIOR, person(5, ['MENTOR'])],
    members: [
      member(1, [], { directChannel: 'open' }),
      member(2, ['AUTHOR']),
      member(3, []),
      member(6, ['MODERATOR'], { directChannel: 'open' }),
    ],
    people: [view(1, { name: 'Тайное другое' }), view(2), view(6), view(7)],
  });
  const before = dir.contents();

  const { code, out, err, asked } = await run();

  expect(code).toBe(0);
  expect(err).toEqual([]);
  expect(asked).toEqual([]);
  expect(out).toEqual([
    `Каталог данных: ${dir.path}`,
    `Люди — копия школы ${COPY}: 4`,
    OF_COPY,
    'Прежних записей: 5',
    `Служебный бот: ${id(BOT)} — запись прежняя`,
    'Изменённые: 2',
    `  ${id(1)}: name, roles`,
    `  ${id(2)}: directChannel`,
    'Новые: 2',
    `  ${id(6)}`,
    `  ${id(7)}`,
    'Из новых не участники — гости, личка неизвестна: 1',
    `  ${id(7)}`,
    'Среди людей сервиса нет — имя, ник, пояс и номер прежние: 1',
    `  ${id(3)}`,
    'Не участники — роли и личка прежние: 1',
    `  ${id(5)}`,
    'Ушли — номер Telegram у другого: 0',
    'Пропущены: 0',
    'Записей будет: 7',
    'Администраторы: 2',
    `  ${id(BOT)}`,
    `  ${id(6)}`,
    'Авторы: 1',
    `  ${id(2)}`,
    'Личка: закрыта — 0, открыта — 2, неизвестна — 5',
    DRY,
  ]);
  expect(out.join('\n')).not.toMatch(PRIVATE);
  expect(dir.contents()).toEqual(before);
});

describe('человек из прежнего файла', () => {
  /** Прежняя запись человека 1 после сборки. */
  const rebuilt = async (prior: Row, own: Row | null, user?: Row) => {
    put({
      prior: [BOT_ROW, prior],
      members: own ? [own, member(2, [])] : [member(2, [])],
      people: [view(2), ...(user ? [user] : [])],
    });
    const { code } = await write();
    expect(code).toBe(0);
    return (dir.rows(USERS) as Row[])[1];
  };

  const FULL = { timeZone: 'Asia/Oral', nameSource: 'given' } as const;

  test.each<{ title: string; prior: Row; user: Row }>([
    {
      title: 'всё сменилось',
      prior: FULL,
      user: {
        name: 'Тайное новое',
        nick: 'secret_new',
        timeZone: 'Europe/Berlin',
        nameSource: 'default',
        telegramId: 777_000_555,
      },
    },
    {
      title: 'появилось, чего не было',
      prior: { nick: undefined },
      user: FULL,
    },
  ])('профиль — из людей сервиса: $title', async ({ prior, user }) => {
    const old = person(1, ['GUEST'], prior);

    expect(await rebuilt(old, member(1, []), view(1, user))).toEqual({
      ...old,
      nick: view(1).nick,
      ...user,
    });
  });

  test('профиль: снятые ник, пояс и источник имени снимаются', async () => {
    const row = await rebuilt(
      person(1, ['GUEST'], FULL),
      member(1, []),
      view(1, { nick: undefined }),
    );

    expect(Object.keys(row ?? {}).sort()).toEqual(
      Object.keys(person(1, ['GUEST']))
        .filter((field) => field !== 'nick')
        .sort(),
    );
  });

  test.each<[prior: string[], own: string[], roles: string[]]>([
    [['ADMIN'], [], ['GUEST']],
    [['GUEST', 'ADMIN'], [], ['GUEST']],
    [['MENTOR', 'AUTHOR', 'ADMIN'], [], ['MENTOR']],
    [['ADMIN', 'AUTHOR'], ['AUTHOR'], ['AUTHOR']],
    [['GUEST'], ['MODERATOR'], ['GUEST', 'ADMIN']],
    [
      ['SUBSCRIBER'],
      ['AUTHOR', 'MODERATOR'],
      ['SUBSCRIBER', 'ADMIN', 'AUTHOR'],
    ],
    [
      ['AUTHOR', 'GUEST', 'ADMIN'],
      ['MODERATOR', 'AUTHOR'],
      ['AUTHOR', 'GUEST', 'ADMIN'],
    ],
  ])('роли %j, у участника %j — станут %j', async (prior, own, roles) => {
    const old = person(1, prior);

    expect(await rebuilt(old, member(1, own), view(1))).toEqual({
      ...old,
      roles,
    });
  });

  test.each<[prior: Row, own: Row]>([
    [{ directChannel: 'open' }, { directChannel: 'blocked' }],
    [{ directChannel: 'blocked' }, { directChannel: 'open' }],
    [{}, { directChannel: 'open' }],
  ])('личка — от участника: %j → %j', async (prior, own) => {
    expect(
      await rebuilt(person(1, ['GUEST'], prior), member(1, [], own), view(1)),
    ).toEqual(person(1, ['GUEST'], own));
  });

  test('среди людей сервиса его нет — профиль прежний, роли и личка — от участника', async () => {
    expect(
      await rebuilt(
        person(1, ['ADMIN'], FULL),
        member(1, ['AUTHOR'], { directChannel: 'open' }),
      ),
    ).toEqual(person(1, ['AUTHOR'], { ...FULL, directChannel: 'open' }));
  });

  test('участника нет, сервис его знает — роли и личка прежние, профиль новый', async () => {
    const old = person(1, ['ADMIN'], { directChannel: 'open' });

    expect(await rebuilt(old, null, view(1, { name: 'Тайное новое' }))).toEqual(
      { ...old, name: 'Тайное новое' },
    );
  });
});

test('новые — следом за прежними, в порядке людей: участник с правами, прочие — гости', async () => {
  put({
    prior: PRIOR,
    members: [
      ...(SAME.members as Row[]),
      member(6, ['AUTHOR', 'MODERATOR'], { directChannel: 'blocked' }),
      member(8, []),
    ],
    people: [
      view(7),
      ...(SAME.people ?? []),
      view(8, { nick: undefined }),
      view(6, { timeZone: 'Asia/Oral', nameSource: 'given' }),
    ],
  });

  expect((await write()).code).toBe(0);
  const fresh = { createdAt: T1, version: 0 };
  expect(dir.rows(USERS)).toEqual([
    ...PRIOR,
    { ...view(7), ...fresh, updatedAt: T1, roles: ['GUEST'] },
    {
      ...person(8, ['GUEST'], fresh),
      nick: undefined,
    },
    {
      ...person(6, ['GUEST', 'ADMIN', 'AUTHOR'], fresh),
      timeZone: 'Asia/Oral',
      nameSource: 'given',
      directChannel: 'blocked',
    },
  ]);
});

test('служебный бот переехал как человек, роль с него сняли — запись прежняя целиком', async () => {
  put({
    ...SAME,
    members: [...(SAME.members as Row[]), member(BOT, [])],
    people: [...(SAME.people ?? []), view(BOT, { name: 'Тайное новое' })],
  });

  expect((await write()).code).toBe(0);
  expect(dir.rows(USERS)).toEqual(PRIOR);
});

describe('пропущенный при переезде', () => {
  const skipped = person(5, ['ADMIN'], { directChannel: 'open' });

  test('никто его номера не занял — запись прежняя', async () => {
    put({ ...SAME, prior: [skipped, ...PRIOR] });

    expect((await write()).code).toBe(0);
    expect(dir.rows(USERS)).toEqual([skipped, ...PRIOR]);
  });

  test.each([
    {
      title: 'он пришёл заново',
      twin: 6,
      members: [member(6, [])],
      people: [view(6, { telegramId: skipped.telegramId })],
    },
    { title: 'он из пары, переехал второй', twin: 1, members: [], people: [] },
  ])(
    'его номер у другого, $title — уходит, названы оба',
    async ({ twin, members, people }) => {
      const spare =
        twin === 1
          ? { ...skipped, telegramId: person(1, []).telegramId }
          : skipped;
      put({
        prior: [spare, ...PRIOR],
        members: [...(SAME.members as Row[]), ...members],
        people: [...(SAME.people ?? []), ...people],
      });

      const { code, out } = await write();

      expect(code).toBe(0);
      expect(out.join('\n')).toContain(
        `Ушли — номер Telegram у другого: 1\n  ${id(5)}: номер у ${id(twin)}`,
      );
      expect((dir.rows(USERS) as Row[]).map(({ uuid }) => uuid)).toEqual([
        ...PRIOR.map(({ uuid }) => uuid),
        ...people.map(({ uuid }) => uuid),
      ]);
    },
  );

  test('пропущены оба из пары, никто не пришёл — обе записи прежние', async () => {
    const pair = [
      person(5, ['GUEST'], { telegramId: 777_000_555 }),
      person(6, ['GUEST'], { telegramId: 777_000_555 }),
    ];
    put({ ...SAME, prior: [...PRIOR, ...pair] });

    expect((await write()).code).toBe(0);
    expect(dir.rows(USERS)).toEqual([...PRIOR, ...pair]);
  });
});

test('снимок сервиса — вместо копии: она не нужна, даже испорченная; лишние поля в файл не идут', async () => {
  put({ ...SAME, people: undefined });
  dir.put(COPY, '[');
  dir.put(
    'снимок.json',
    [...(SAME.people ?? []), view(7)].map((user) => ({
      ...user,
      updatedAt: T2,
      version: 5,
    })),
  );
  const snapshot = dir.file('снимок.json');
  // Путь — от каталога, где оператор: у данных он другой.
  const typed = relative(process.cwd(), snapshot);

  const { code, out } = await run(['--snapshot', typed, '--write'], ['да']);

  expect(code).toBe(0);
  expect(out[1]).toBe(`Люди — снимок сервиса ${snapshot}: 4`);
  expect(out).not.toContain(OF_COPY);
  expect(out[2]).toBe(
    `  с копией школы не сверен (${COPY} — не JSON): урезан ли он, не видно`,
  );
  expect(out.at(-1)).toBe(
    `Сошлось: людей прежнего файла — 5, ${MOVED}, ${MEMBERS}, ${snapshot} прежние`,
  );
  expect(dir.rows(USERS)).toEqual([
    ...PRIOR,
    {
      ...view(7),
      createdAt: T1,
      updatedAt: T1,
      version: 0,
      roles: ['GUEST'],
    },
  ]);
});

describe('снимок сервиса сверяется с копией школы', () => {
  const snapshot = (...users: object[]) => {
    dir.put('снимок.json', users);
    return ['--snapshot', dir.file('снимок.json')];
  };
  const people = SAME.people ?? [];

  test('есть каждый из копии — сказано, сколько их; пришедший мимо школы не помеха', async () => {
    put({
      ...SAME,
      people: [
        ...people,
        view(6, { uuid: 'ABCDEF00-0000-4000-8000-00000000000A' }),
      ],
    });

    const { code, out } = await run(
      snapshot(
        ...people,
        view(7),
        view(6, { uuid: 'abcdef00-0000-4000-8000-00000000000a' }),
      ),
    );

    expect(code).toBe(0);
    expect(out[2]).toBe('  сверен с копией школы: в нём есть каждый из 4');
  });

  test('источник урезан — назван каждый, кого знает копия, хоть число людей и не меньше; --skip не выход', async () => {
    // 1 и 2 — из прежнего файла, 7 и 6 — новые, 6 — участник: без сверки у
    // первых молча остался бы старый профиль, а 7 пропал бы. Каждый — один раз.
    const six = 'abcdef00-0000-4000-8000-000000000006';
    put({
      ...SAME,
      members: [
        ...(SAME.members as Row[]),
        member(6, [], { uuid: six.replace('abc', 'AbC') }),
      ],
      people: [...people, view(7), view(6, { uuid: six.toUpperCase() })],
    });
    const before = dir.contents();
    const args = snapshot(view(3), view(8), view(9), view(10));

    const { code, out, err, asked } = await run(
      [...args, '--skip', id(1), '--write'],
      ['да'],
    );

    expect(code).toBe(1);
    expect(asked).toEqual([]);
    expect(err).toEqual([
      `Помехи: 4. Ничего не записано, порядок — ${GUIDE}`,
      ...[id(1), id(2), id(7), six].map(
        (uuid) =>
          `  ${dir.file('снимок.json')}: ${uuid} — нет, а копия школы его знает: источник урезан или старше копии. Сними снимок заново либо возьми копию школы`,
      ),
    ]);
    expect(out[2]).toBe('  сверен с копией школы: нет 4 из 5');
    expect([...out, ...err].join('\n')).not.toMatch(PRIVATE);
    expect(dir.has(USERS)).toBe(false);
    expect(Object.keys(dir.contents()).sort()).toEqual(
      [...Object.keys(before), dir.file('снимок.json')].sort(),
    );
    // Выход — сама копия: она знает каждого из них.
    expect((await run()).code).toBe(0);
  });

  test('копии нет — сверять не с чем, помехи нет, и это сказано', async () => {
    put({ ...SAME, people: undefined });

    const { code, out } = await run(snapshot(...people));

    expect(code).toBe(0);
    expect(out[2]).toBe(
      `  с копией школы не сверен (${COPY} — нет файла): урезан ли он, не видно`,
    );
  });
});

describe('помеха — код 1, вопроса нет, каталог прежний', () => {
  const botTwin = { telegramId: BOT_ROW.telegramId };
  const members = SAME.members as Row[];
  const people = SAME.people ?? [];

  type Case = {
    readonly title: string;
    readonly data: Data;
    readonly args?: readonly string[];
    readonly says: readonly string[];
    /** С этим `--skip` помехи нет. */
    readonly skip?: number;
  };

  test.each<Case>([
    {
      title: 'исходных файлов нет — названы все',
      data: {},
      says: [
        `${MOVED} — нет файла`,
        `${MEMBERS} — нет файла`,
        `${COPY} — нет файла`,
      ],
    },
    {
      title: 'исходные не читаются',
      data: {
        prior: [BOT_ROW, person(1, ['OWNER'])],
        members: [member(1, ['ADMIN'])],
        people: [view(1, { name: 7 }), view(2), view(2)],
      },
      says: [
        `${MOVED}: ${id(1)} — не по схеме: roles`,
        `${MEMBERS}: ${id(1)} — не по схеме: roles`,
        `${COPY}: ${id(1)} — не по схеме: name`,
        `${COPY}: ${id(2)} — uuid у нескольких записей: индексы 1, 2`,
      ],
    },
    {
      title: 'участника нет ни среди людей, ни в прежнем файле',
      data: { ...SAME, members: [...members, member(6, [])] },
      says: [
        `${MEMBERS}: ${id(6)} — нет ни в ${COPY}, ни в ${MOVED}: возьми другой источник людей; нет нигде — --skip, и он получит новый uuid`,
      ],
      skip: 6,
    },
    {
      title: 'номер нового — у служебного бота',
      data: {
        ...SAME,
        members: [...members, member(6, [])],
        people: [...people, view(6, botTwin)],
      },
      says: [
        `Человек ${id(6)} — номер Telegram тот же, что у ${id(BOT)}; ссылок на запись — 0: лишнего — в --skip`,
      ],
      skip: 6,
    },
    {
      title: 'у прежнего без записи участника номер служебного бота',
      data: {
        ...SAME,
        members: members.slice(1),
        people: [view(1, botTwin), ...people.slice(1)],
      },
      says: [
        `Человек ${id(1)} — номер Telegram тот же, что у ${id(BOT)}; ссылок на запись — 0: лишнего — в --skip`,
      ],
      skip: 1,
    },
    {
      title: 'номер прежнего участника — у нового: сервис его потерял',
      data: {
        ...SAME,
        people: [
          ...people.slice(1),
          view(6, { telegramId: person(1, []).telegramId }),
        ],
      },
      says: [
        `Человек ${id(1)} — номер Telegram тот же, что у ${id(6)}; ссылок на запись — 0: лишнего — в --skip`,
        `Человек ${id(6)} — номер Telegram тот же, что у ${id(1)}; ссылок на запись — 0: лишнего — в --skip`,
      ],
      skip: 6,
    },
    {
      title: '--skip: такого нет, не uuid; служебный бот среди них не помеха',
      data: { ...SAME, people: [...people, view(BOT)] },
      args: ['--skip', id(9), '--skip', 'Тайное имя', '--skip', id(BOT)],
      says: [
        `--skip ${id(9)} — нет ни среди участников, ни среди людей сервиса: список --skip у back свой`,
        '--skip № 2 — это не uuid',
      ],
    },
  ])('$title', async ({ data, args = [], says, skip }) => {
    put({ ...data });
    dir.put('x', '');
    const before = dir.contents();

    const { code, out, err, asked } = await run([...args, '--write'], ['да']);

    expect(code).toBe(1);
    expect(asked).toEqual([]);
    expect(err).toEqual([
      `Помехи: ${says.length}. Ничего не записано, порядок — ${GUIDE}`,
      ...says.map((line) => `  ${line}`),
    ]);
    expect([...out, ...err].join('\n')).not.toMatch(/тайн|secret|777|OWNER/i);
    expect(dir.contents()).toEqual(before);
    if (skip !== undefined) {
      expect((await run(['--skip', id(skip).toUpperCase()])).code).toBe(0);
    }
  });

  test('номер у двоих: у кого в школе записи, видно по числу ссылок', async () => {
    put({
      ...SAME,
      people: [
        ...people.slice(1),
        view(6, { telegramId: person(1, []).telegramId }),
      ],
    });
    dir.put('streams/streams.json', [{ mentor: id(1), students: [id(1)] }]);
    // Беседу с ботом держит каждый, кто ему написал: это ещё не учёба.
    dir.put('conversations/bot/a.json', { person: id(1) });
    dir.put('conversations/bot/b.json', { person: id(6) });

    const { err } = await run();

    expect(err.slice(1)).toEqual([
      expect.stringContaining(
        `${id(6)}; ссылок на запись — 3 (conversations — 1, streams — 2):`,
      ),
      expect.stringContaining(
        `${id(1)}; ссылок на запись — 1 (conversations — 1):`,
      ),
    ]);

    // Файл не прочесть — сосчитаны не все, но откат из-за этого не стоит.
    symlinkSync('нет-такого', dir.file('битая'));
    expect((await run()).err.slice(1)).toEqual([
      expect.stringContaining('ссылок на запись — не меньше 3 ('),
      expect.stringContaining('ссылок на запись — не меньше 1 ('),
    ]);
  });

  test('--skip прежнего, чей номер у нового, — он и уходит', async () => {
    put({
      ...SAME,
      members: [...members, member(6, [])],
      people: [
        ...people.slice(1),
        view(6, { telegramId: person(1, []).telegramId }),
      ],
    });

    const { code, out } = await run(['--skip', id(1)]);

    expect(code).toBe(0);
    expect(out).toContain(`  ${id(1)}: номер у ${id(6)}`);
  });

  test('пропущенные — каждый с тем, что с ним станет; в «Не участники» их нет', async () => {
    const twin = { telegramId: person(3, []).telegramId };
    put({
      prior: [...PRIOR, person(5, ['MENTOR'])],
      members: [
        member(1, [], { directChannel: 'blocked' }),
        ...members.slice(1),
        member(6, ['MODERATOR', 'AUTHOR']),
        member(7, []),
        member(8, []),
      ],
      people: [
        view(1, { name: 'Тайное новое' }),
        ...people.slice(1),
        view(6),
        view(7, { telegramId: person(2, []).telegramId }),
        view(9, twin),
        view(BOT),
      ],
    });
    dir.put('streams/streams.json', [{ students: [id(6), id(1)] }]);
    const skipped = [1, 2, 3, 6, 8, 9, BOT].map((n) => id(n));

    const { code, out, err } = await run(
      [...skipped, id(1)].flatMap((uuid) => ['--skip', uuid.toUpperCase()]),
    );

    expect(err).toEqual([]);
    expect(code).toBe(0);
    const from = out.indexOf('Пропущены: 7');
    expect(out.slice(from + 1, from + 8)).toEqual([
      `  ${id(1)}: запись прежняя, роли — ADMIN, GUEST, личка — открыта; не внесено: name, roles, directChannel`,
      `  ${id(2)}: в файле не будет, его номер Telegram у ${id(7)}; пропадут роли — AUTHOR, ссылок на него — 0`,
      `  ${id(3)}: запись прежняя, роли — GUEST, личка — неизвестна; не внесено: ничего, перемен нет`,
      `  ${id(6)}: в файле не будет, напишет боту — получит новый uuid; пропадут роли — ADMIN, AUTHOR, ссылок на него — 1 (streams — 1)`,
      `  ${id(8)}: в файле не будет, напишет боту — получит новый uuid; пропадут роли — нет, ссылок на него — 0`,
      `  ${id(9)}: в файле не будет, его номер Telegram у ${id(3)}; пропадут роли — нет, ссылок на него — 0`,
      `  ${id(BOT)}: служебный бот, запись и так прежняя`,
    ]);
    expect(out).toContain('Не участники — роли и личка прежние: 1');
    expect(out).toContain(`  ${id(5)}`);
    expect(out).toContain('Изменённые: 0');
    expect(out).toContain(
      'Среди людей сервиса нет — имя, ник, пояс и номер прежние: 0',
    );
    expect(out.join('\n')).not.toMatch(PRIVATE);
  });

  test('--skip прежнего — о нём ничего нового', async () => {
    put({
      ...SAME,
      members: [member(1, []), ...members.slice(1)],
      people: [view(1, { name: 'Тайное новое' }), ...people.slice(1)],
    });

    expect((await run(['--skip', id(1), '--write'], ['да'])).code).toBe(0);
    expect(dir.rows(USERS)).toEqual(PRIOR);
  });

  test.each([
    ['Тайное имя', '--bot — это не uuid: проверь BOT_ADMIN_UUID'],
    [
      id(9),
      `--bot ${id(9)} — такой записи в ${MOVED} нет: проверь BOT_ADMIN_UUID`,
    ],
    [
      id(2),
      `--bot ${id(2)} — в ${MOVED} это не ADMIN, v0.31.0 с ним не стартует: проверь BOT_ADMIN_UUID`,
    ],
  ])('--bot %s', async (bot, says) => {
    put(SAME);

    const { code, err } = await dir.run(['back', '--bot', bot]);

    expect(code).toBe(1);
    expect(err.slice(1)).toEqual([`  ${says}`]);
  });

  test('снимок — не файл людей сервиса', async () => {
    put(SAME);

    const { code, err } = await run(['--snapshot', dir.file(COPY)]);

    expect(code).toBe(1);
    expect(err.slice(1)).toEqual(
      [0, 1, 2].map(
        (index) =>
          `  ${dir.file(COPY)}: индекс ${index} — не по схеме: uuid, name, telegramId, createdAt`,
      ),
    );
  });
});

describe('запись', () => {
  test('повтор — «уже собрано», без вопроса; изменился участник — назван', async () => {
    put(SAME);

    const { asked, out } = await write();
    expect(asked).toEqual([
      `Записать людей прежнего файла (4) в ${dir.path}? Бот остановлен, снимок снят? Напиши «да»: `,
    ]);
    expect(out.slice(-2)).toEqual([
      `Записано: ${USERS}`,
      `Сошлось: людей прежнего файла — 4, ${MOVED}, ${MEMBERS}, ${COPY} прежние`,
    ]);

    const again = await run(['--write'], ['да']);
    expect(again.code).toBe(0);
    expect(again.asked).toEqual([]);
    expect(again.out.at(-1)).toBe(DONE);

    put({ members: [member(1, []), ...(SAME.members as Row[]).slice(1)] });
    const { code, err } = await run(['--write'], ['да']);
    expect(code).toBe(1);
    expect(err.slice(1)).toEqual([
      `  ${USERS}: ${id(1)} — другие поля: roles, directChannel`,
    ]);
  });

  test('uuid служебного бота заглавными — тот же бот', async () => {
    const uuid = 'abcdef00-0000-4000-8000-000000000001';
    put({ ...SAME, prior: [{ ...BOT_ROW, uuid }, ...PRIOR.slice(2)] });

    const { out } = await dir.run([
      'back',
      '--bot',
      uuid.toUpperCase(),
      '--skip',
      id(1),
    ]);

    expect(out).toContain(`Служебный бот: ${uuid} — запись прежняя`);
  });

  test('uuid заглавными, где бы ни лежал, — тот же человек: перемены внесены, второй записи нет', async () => {
    const uuid = (n: number) => `abcdef00-0000-4000-8000-00000000000${n}`;
    const upper = (n: number) => uuid(n).toUpperCase();
    const bot = { ...BOT_ROW, uuid: upper(9) };
    const old = person(1, ['GUEST'], { uuid: upper(1) });
    const alone = person(2, ['GUEST'], { uuid: upper(2) });
    const other = person(3, ['GUEST'], { uuid: uuid(3) });
    put({
      prior: [bot, old, alone, other],
      members: [
        member(1, ['AUTHOR'], { uuid: uuid(1) }),
        // Сервис его не знает: прежняя запись есть, и помехи нет.
        member(2, ['AUTHOR'], { uuid: uuid(2) }),
        member(3, ['AUTHOR'], { uuid: upper(3) }),
        member(4, ['AUTHOR'], { uuid: uuid(4) }),
      ],
      people: [
        view(1, { uuid: uuid(1), name: 'Тайное новое' }),
        view(3, { uuid: upper(3), name: 'Тайное новое' }),
        view(4, { uuid: upper(4) }),
      ],
    });

    const { code, out, err } = await dir.run(
      ['back', '--bot', uuid(9), '--write'],
      ['да'],
    );

    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(out).toContain(`Служебный бот: ${uuid(9)} — запись прежняя`);
    const roles = ['GUEST', 'AUTHOR'];
    expect(dir.rows(USERS)).toEqual([
      bot,
      { ...old, name: 'Тайное новое', roles },
      { ...alone, roles },
      // Запись остаётся со своим uuid, каким он лежал.
      { ...other, name: 'Тайное новое', roles },
      // Новая — строчными: так uuid отдаёт схема (D-170 dmg-core).
      { ...person(4, roles, { uuid: uuid(4) }), version: 0 },
    ]);
  });

  test.each([MOVED, MEMBERS, COPY, USERS])(
    'пока ждали ответа, изменился %s — не записано, код 1',
    async (file) => {
      put(SAME);
      let changed = {};

      const { code, err } = await run(['--write'], [], {
        prompt: () => {
          dir.put(file, '[]');
          changed = dir.contents();
          return 'да';
        },
      });

      expect(code).toBe(1);
      expect(err[0]).toContain(`изменился ${file} — бот не остановлен?`);
      expect(dir.contents()).toEqual(changed);
    },
  );

  test('на диске не то — код 1, бота не запускать', async () => {
    put(SAME);

    const { code, err } = await run(['--write'], ['да'], {
      log: (line) => {
        if (line === `Записано: ${USERS}`) rmSync(dir.file(USERS));
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual([
      `Записано, но не сошлось: 1. Бота не запускать, порядок — ${GUIDE}`,
      `  ${USERS} — нет файла`,
    ]);
  });
});
