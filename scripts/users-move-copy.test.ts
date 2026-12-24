import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from 'bun:test';
import { chmodSync, existsSync } from 'node:fs';
import {
  appClock,
  ConsoleLogger,
  SchoolPeople,
  usersSource,
} from '@o-scl/assembly';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import type { Identified } from 'dmg-core';
import {
  ApiApp,
  CommandEndpoint,
  InProcEventBus,
  InProcInbox,
  InProcOutbox,
  InProcReplayStore,
} from 'dmg-core/app';
import { useTempDir } from 'dmg-core/testing';
import { users } from 'open-users/connect';
import type { LapseScriptIo } from './lapse.types';
import {
  COPY,
  DRY,
  GUIDE,
  id,
  MEMBERS,
  member,
  PRIVATE,
  UsersMoveDir,
  view,
} from './users-move.test-kit';

// Команда `copy`: кого в копии нет, того бот при сбое сервиса не узнает.
// Сервис — настоящий протокол над вымышленными людьми, порт — любой свободный.

const tmp = useTempDir('users-move-copy-');
const dir = new UsersMoveDir(() => tmp().path);

const DRAFT = `${COPY}.draft`;

type People = ReturnType<typeof view>[];
type Handle = (request: Request) => Promise<Response>;

let server: Bun.Server<undefined>;
let handle: Handle;
let requests = 0;

/** С этого момента сервис знает этих людей. */
const serve = (people: People) => {
  const logger = new ConsoleLogger();
  const bus = new InProcEventBus(logger);
  const api = new ApiApp<Identified>(
    {
      bus,
      outbox: new InProcOutbox(bus),
      inbox: new InProcInbox(),
      replay: new InProcReplayStore({ clock: appClock }),
      clock: appClock,
      logger,
      mode: 'test',
      oplog: { append: async () => {} },
    },
    [users({ people })],
  );
  handle = new CommandEndpoint(api, [UserModuleDef], logger).handle;
};

/** Сервис есть, но отвечает так. */
const answer = (value: unknown, status = 200) => {
  handle = async () => Response.json(value, { status });
};
const silence = () => answer({}, 502);

const logged: string[] = [];
const spies: { mockRestore(): void }[] = [];

beforeAll(() => {
  server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: (request) => {
      requests += 1;
      return handle(request);
    },
  });
});
afterAll(() => server.stop(true));
beforeEach(() => {
  requests = 0;
  logged.length = 0;
  for (const level of ['log', 'warn', 'error'] as const) {
    spies.push(
      spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      }),
    );
  }
  serve([view(1), view(2), view(3), view(9)]);
});
afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
});

const url = () => `http://127.0.0.1:${server.port}`;

const run = (
  args: readonly string[] = [],
  answers: string[] = [],
  io: Partial<LapseScriptIo> = {},
) => dir.run(['copy', ...args], answers, io, url());

const MEMBER_ROWS = [member(1, ['MODERATOR']), member(2, []), member(3, [])];

/** Кто в файле копии. */
const copied = () =>
  (dir.rows(COPY) as { user: { uuid: string } }[]).map(({ user }) => user.uuid);

test('предпросмотр: сервис знает каждого; каталог прежний, вопроса нет', async () => {
  dir.put(MEMBERS, MEMBER_ROWS);
  const before = dir.contents();

  const { code, out, err, asked } = await run();

  expect(code).toBe(0);
  expect(err).toEqual([]);
  expect(asked).toEqual([]);
  expect(out).toEqual([
    `Каталог данных: ${dir.path}`,
    'Участников: 3',
    'Сервис людей знает из них: 3',
    DRY,
  ]);
  expect(dir.contents()).toEqual(before);
});

describe('запись', () => {
  test('в копии каждый участник и только они; бот прочтёт её и без сервиса', async () => {
    dir.put(MEMBERS, MEMBER_ROWS);

    const { code, out, asked } = await run(['--write'], ['да']);

    expect(code).toBe(0);
    expect(asked).toEqual([
      `Записать людей копии (3) в ${dir.path}? Бот остановлен, снимок снят? Напиши «да»: `,
    ]);
    expect(out.slice(-2)).toEqual([
      `Записано: ${COPY}`,
      `Сошлось: людей копии — 3, ${MEMBERS} прежний`,
    ]);
    expect(copied()).toEqual([id(1), id(2), id(3)]);
    expect(dir.has(DRAFT)).toBe(false);

    silence();
    const bot = new SchoolPeople(
      usersSource(dir.path, url(), dir.file(COPY)),
      'production',
    );
    expect(await bot.byIds([id(1), id(2), id(3)])).toEqual({
      users: [view(1), view(2), view(3)],
      unavailable: [],
    });
  });

  test('участников больше ста — в копии все', async () => {
    const all = Array.from({ length: 101 }, (_, n) => n);
    serve(all.map((n) => view(n)));
    dir.put(
      MEMBERS,
      all.map((n) => member(n, [])),
    );

    expect((await run(['--write'], ['да'])).code).toBe(0);
    expect(copied()).toEqual(all.map((n) => id(n)));
  });

  test('ответ не «да» — ничего не записано, код 1', async () => {
    dir.put(MEMBERS, MEMBER_ROWS);
    const before = dir.contents();

    const { code, out } = await run(['--write'], ['нет']);

    expect(code).toBe(1);
    expect(out.at(-1)).toBe('Ничего не записано');
    expect(dir.contents()).toEqual(before);
  });

  test('черновик прерванной попытки в копию не попадает', async () => {
    dir.put(MEMBERS, MEMBER_ROWS);
    dir.put(DRAFT, [{ user: view(9), at: Date.now() }]);

    expect((await run(['--write'], ['да'])).code).toBe(0);
    expect(copied()).toEqual([id(1), id(2), id(3)]);
    expect(dir.has(DRAFT)).toBe(false);
  });
});

describe('сервис не ответил как надо — код 1, лежащее не тронуто', () => {
  const NO_ANSWER = 'сервис людей — Люди не прочитаны: SERVICE_UNAVAILABLE';
  const LIES = `${COPY} — уже лежит: отложи её и повтори`;
  const cases = [
    {
      title: 'молчит',
      spoil: silence,
      says: NO_ANSWER,
      breaks: 'Люди не прочитаны: SERVICE_UNAVAILABLE',
    },
    {
      title: 'не знает участника',
      spoil: () => serve([view(1), view(3)]),
      says: `${MEMBERS}: ${id(2)} — сервис людей такого не знает`,
      breaks: `${DRAFT}: ${id(2)} — записи нет`,
    },
    {
      title: 'отвечает не по договору',
      // Негодное — из тех значений, что выдали бы человека: их цитирует схема.
      spoil: () =>
        answer({
          ok: true,
          value: {
            users: [
              { ...view(1), telegramId: '777000001', timeZone: 'тайный пояс' },
            ],
            unavailable: [],
          },
        }),
      says: 'сервис людей — Люди не прочитаны: SERVER_INTERNAL',
      breaks: 'Люди не прочитаны: SERVER_INTERNAL',
    },
  ];

  test.each(cases)('$title', async ({ spoil, says }) => {
    dir.put(MEMBERS, MEMBER_ROWS);
    const lying = [{ user: view(1), at: Date.now() }];

    for (const copy of [undefined, lying]) {
      if (copy) dir.put(COPY, copy);
      const before = dir.contents();
      spoil();

      const { code, err, asked } = await run(['--write'], ['да']);

      expect(code).toBe(1);
      expect(asked).toEqual([]);
      expect(err.slice(1)).toEqual(
        (copy ? [LIES, says] : [says]).map((line) => `  ${line}`),
      );
      expect(dir.contents()).toEqual(before);
    }
    expect(logged.join('\n')).not.toMatch(PRIVATE);
  });

  test.each(cases)('пока ждали ответа, $title', async ({ spoil, breaks }) => {
    dir.put(MEMBERS, MEMBER_ROWS);
    const before = dir.contents();

    const { code, err } = await run(['--write'], [], {
      prompt: () => {
        spoil();
        return 'да';
      },
    });

    expect(code).toBe(1);
    // Причина — та, что была: уборка черновика её не заслоняет.
    expect(err[0]).toBe(`Запись сорвалась: ${breaks}`);
    expect(err[1]).toBe(
      `Файла ${COPY} нет, ${MEMBERS} прежний: устрани причину и повтори команду`,
    );
    expect([...err, ...logged].join('\n')).not.toMatch(PRIVATE);
    expect(dir.contents()).toEqual(before);
  });
});

test('сервис умолк на второй сотне — неполной копии нет, названы недостающие', async () => {
  const all = Array.from({ length: 102 }, (_, n) => n);
  serve(all.map((n) => view(n)));
  dir.put(
    MEMBERS,
    all.map((n) => member(n, [])),
  );
  const before = dir.contents();

  const { code, err } = await run(['--write'], [], {
    prompt: () => {
      const honest = handle;
      handle = (request) => {
        silence();
        return honest(request);
      };
      return 'да';
    },
  });

  expect(code).toBe(1);
  expect(err[0]).toBe(
    `Запись сорвалась: ${DRAFT}: ${id(100)} — записи нет; ${DRAFT}: ${id(101)} — записи нет`,
  );
  expect(dir.contents()).toEqual(before);
});

describe('помеха — код 1, вопроса нет, каталог прежний', () => {
  const NO_VERSION = '11111111-1111-1111-1111-111111111111';

  test.each([
    {
      title: 'участников нет',
      members: undefined,
      says: [`${MEMBERS} — нет файла`],
    },
    {
      title: 'участников ни одного',
      members: [],
      says: [`${MEMBERS} — ни одной записи`],
    },
    {
      title: 'участник не по схеме, другой дважды',
      members: [member(1, ['ADMIN']), member(2, []), member(2, [])],
      says: [
        `${MEMBERS}: ${id(1)} — не по схеме: roles`,
        `${MEMBERS}: ${id(2)} — uuid у нескольких записей: индексы 1, 2`,
      ],
    },
    {
      title: 'uuid, из-за которого сервис отверг бы весь список',
      members: [member(1, []), member(2, [], { uuid: NO_VERSION })],
      says: [
        `${MEMBERS}: ${NO_VERSION} — uuid без версии или варианта: сервис людей его не примет, и пропуск (--skip) с ним тоже`,
      ],
    },
  ])('$title — сервис не спрашивается', async ({ members, says }) => {
    dir.put(COPY, '[');
    if (members) dir.put(MEMBERS, members);
    const before = dir.contents();

    const { code, err, asked } = await run(['--write'], ['да']);

    expect(code).toBe(1);
    expect(asked).toEqual([]);
    expect(err).toEqual([
      `Помехи: ${says.length + 1}. Ничего не записано, порядок — ${GUIDE}`,
      ...says.map((line) => `  ${line}`),
      `  ${COPY} — уже лежит: отложи её и повтори`,
    ]);
    expect(requests).toBe(0);
    expect(dir.contents()).toEqual(before);
  });

  test.each([
    [undefined, 'Не задан USERS_URL — адрес сервиса людей'],
    ['', 'Не задан USERS_URL — адрес сервиса людей'],
    [
      'localhost',
      'USERS_URL — адрес сервиса людей, http(s)://…, а задано «localhost»',
    ],
  ])('USERS_URL %p — данные не читаются', async (usersUrl, says) => {
    // Прочти он каталог — назвал бы, что участников нет.
    const { code, out, err } = await dir.run(['copy'], [], {}, usersUrl);

    expect(code).toBe(1);
    expect(out).toHaveLength(1);
    expect(err).toEqual([says]);
  });
});

describe('пока ждали ответа', () => {
  test.each([
    [MEMBERS, MEMBER_ROWS.slice(1)],
    [COPY, [{ user: view(9), at: 1 }]],
  ])('изменился %s — не записано, код 1', async (file, content) => {
    dir.put(MEMBERS, MEMBER_ROWS);
    let changed = {};

    const { code, err } = await run(['--write'], [], {
      prompt: () => {
        dir.put(file, content);
        changed = dir.contents();
        return 'да';
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual([
      `Ничего не записано: пока ждали ответа, изменился ${file} — бот не остановлен? Проверь pm2 status и начни заново`,
    ]);
    expect(dir.contents()).toEqual(changed);
  });

  test('участники сменились, пока шла запись, — «не сошлось», а не готово', async () => {
    dir.put(MEMBERS, MEMBER_ROWS);

    const { code, out, err } = await run(['--write'], [], {
      prompt: () => {
        const honest = handle;
        handle = (request) => {
          dir.put(MEMBERS, [...MEMBER_ROWS, member(9, [])]);
          return honest(request);
        };
        return 'да';
      },
    });

    expect(code).toBe(1);
    expect(out.at(-1)).toBe(`Записано: ${COPY}`);
    expect(err).toEqual([
      `Записано, но не сошлось: 1. Бота не запускать, порядок — ${GUIDE}`,
      `  ${MEMBERS} — изменился во время записи`,
    ]);
  });

  test('бот поднялся, пока сервис отвечал, — его копия не затёрта', async () => {
    dir.put(MEMBERS, MEMBER_ROWS);
    const own = [{ user: view(9), at: 1 }];

    const { code, err } = await run(['--write'], [], {
      prompt: () => {
        const honest = handle;
        handle = (request) => {
          dir.put(COPY, own);
          return honest(request);
        };
        return 'да';
      },
    });

    expect(code).toBe(1);
    expect(err[0]).toContain(`изменился ${COPY}`);
    expect(dir.rows(COPY)).toEqual(own);
    expect(dir.has(DRAFT)).toBe(false);
  });
});

test('файл не записать — код 1, копии нет, повтор проходит', async () => {
  dir.put(MEMBERS, MEMBER_ROWS);
  dir.put('users/x', '');
  chmodSync(dir.file('users'), 0o555);

  const { code, err } = await run(['--write'], ['да']);

  chmodSync(dir.file('users'), 0o755);
  expect(code).toBe(1);
  // Причина — одной строкой, без списка всех участников.
  expect(err[0]).toBe(`Запись сорвалась: ${DRAFT} — не записан: EACCES`);
  expect(existsSync(dir.file(COPY))).toBe(false);
  expect((await run(['--write'], ['да'])).code).toBe(0);
});

test.each([
  {
    title: 'не хватает участника',
    rows: [1, 2].map((n) => ({ user: view(n), at: 1 })),
    says: [`${COPY}: ${id(3)} — записи нет`],
  },
  {
    title: 'лишний человек',
    rows: [1, 2, 3, 9].map((n) => ({ user: view(n), at: 1 })),
    says: [`${COPY}: ${id(9)} — лишняя запись`],
  },
  {
    title: 'бот такую не прочтёт',
    rows: [1, 2, 3].map((n) => ({ user: view(n) })),
    says: [`${COPY} — не прочтёт бот: open-users: файл копии`],
  },
])(
  'записано, но на диске не то: $title — бота не запускать',
  async ({ rows, says }) => {
    dir.put(MEMBERS, MEMBER_ROWS);

    const { code, err } = await run(['--write'], ['да'], {
      log: (line) => {
        if (line === `Записано: ${COPY}`) dir.put(COPY, rows);
      },
    });

    expect(code).toBe(1);
    expect(err[0]).toBe(
      `Записано, но не сошлось: ${says.length}. Бота не запускать, порядок — ${GUIDE}`,
    );
    expect(err.slice(1)).toEqual(
      says.map((line) => expect.stringContaining(line)),
    );
    expect(err.join('\n')).not.toMatch(PRIVATE);
  },
);
