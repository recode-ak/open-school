import { describe, expect, test } from 'bun:test';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { NUR_UUID } from './_app';
import type { LapseScriptIo } from './lapse.types';
import { memoryIo } from './lapse-data.test-kit';
import { UserSplitScript } from './user-split';

// Все данные — временный каталог ОС: скрипт пишет в записи людей.
const tmp = useTempDir('user-split-script-');

const USERS = 'users/users.json';
const MEMBERS = 'members/members.json';
const SCRIPT = join(import.meta.dir, 'user-split.ts');

const id = testUuid;
const T1 = 1778676960000;

// Тексты — поведение: по ним оператор при стоящем боте решает, что делать.
const GUIDE = 'docs/guides/ops/user-split.md';
const RESTORE = `Бота не запускать, верни снимок — ${GUIDE}`;
const USAGE = `Не понимаю вызов. Можно: без флагов, --apply, --rollback, --rollback --apply, --check [<каталог снимка>]. Порядок — ${GUIDE}`;
const WORLD =
  '  world.json — тестовый мир: в production новая версия не запустится';

type Row = Readonly<Record<string, unknown>>;

const person = (n: number, roles: string[], more: Row = {}): Row => ({
  uuid: id(n),
  name: `Тайное имя ${n}`,
  nick: `secret_nick_${n}`,
  telegramId: 777_000_000 + n,
  roles,
  createdAt: T1,
  ...more,
});

/** Двойники: 5 и 6 — один номер, права те же; 7, 8 и 9 — один номер, права разные. */
const OLD: readonly Row[] = [
  person(1, ['ADMIN', 'GUEST'], { directChannel: 'open', uuid: NUR_UUID }),
  person(2, ['AUTHOR', 'SUBSCRIBER'], { directChannel: 'blocked' }),
  person(3, ['ADMIN', 'AUTHOR']),
  person(4, ['MENTOR']),
  person(5, ['GUEST'], { telegramId: 777_000_555, directChannel: 'open' }),
  person(6, ['GUEST'], { telegramId: 777_000_555, directChannel: 'blocked' }),
  person(7, ['GUEST'], { telegramId: 777_000_777 }),
  person(8, ['AUTHOR'], { telegramId: 777_000_777 }),
  person(9, ['GUEST'], { telegramId: 777_000_777 }),
];

const text = (content: unknown) =>
  typeof content === 'string' ? content : JSON.stringify(content, undefined, 2);

const dbDir = () => tmp().file('data');
const SNAPSHOT = () => tmp().file('snapshot');

const put = (file: string, content: unknown, dir = dbDir()) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text(content));
};

const contents = (dir = dbDir()) =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((path) => [path, readFileSync(path, 'utf8')]),
  );

/** Запуск с ответами на вопросы; `io` — подмена части ввода-вывода. */
const run = async (
  args: readonly string[],
  answers: string[] = [],
  io: Partial<LapseScriptIo> = {},
) => {
  const memory = memoryIo(answers);
  const code = await UserSplitScript.run(args, dbDir(), {
    ...memory.io,
    ...io,
  });
  return { code, out: memory.out, err: memory.err, asked: memory.asked };
};

/** Перенесённый каталог и снимок до переноса. */
const splitDone = async () => {
  put(USERS, OLD);
  put(USERS, OLD, SNAPSHOT());
  expect((await run(['--apply'], ['да'])).code).toBe(0);
};

describe('предпросмотр', () => {
  test('вперёд: числа, uuid прав и двойников; каталог прежний, вопросов нет', async () => {
    put(USERS, OLD);
    const before = contents();

    const { code, out, err, asked } = await run([]);

    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect(asked).toEqual([]);
    expect(out).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Перенос: роли и личка — из записей людей к участникам',
      'Людей: 9, из них прежнего вида: 9',
      'Модераторы: 2',
      `  ${NUR_UUID}`,
      `  ${id(3)}`,
      'Авторы: 3',
      `  ${id(2)}`,
      `  ${id(3)}`,
      `  ${id(8)}`,
      'Личка: open — 2, blocked — 2, неизвестна — 5',
      'Участников будет: 6',
      'Снимаются роли: GUEST рядом с другой — 1, SUBSCRIBER — 1, MENTOR — 1',
      'Повторяющихся номеров Telegram: 2, из них с разными правами: 1',
      `  ${id(7)}, ${id(8)}, ${id(9)}`,
    ]);
    expect(contents()).toEqual(before);
  });

  test('обратно: числа по обоим файлам, участник без человека — uuid', async () => {
    await splitDone();
    const members = JSON.parse(readFileSync(join(dbDir(), MEMBERS), 'utf8'));
    put(MEMBERS, [...members, { ...members[1], uuid: id(40) }]);
    const before = contents();

    const { code, out } = await run(['--rollback']);

    expect(code).toBe(0);
    expect(out).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Обратный перенос: роли и личка — от участников в записи людей',
      'Людей: 9, из них прежнего вида: 0',
      'Модераторы: 2',
      `  ${NUR_UUID}`,
      `  ${id(3)}`,
      'Авторы: 3',
      `  ${id(2)}`,
      `  ${id(3)}`,
      `  ${id(8)}`,
      'Личка: open — 2, blocked — 2, неизвестна — 5',
      'Участников: 7, из них без человека: 1',
      `  ${id(40)}`,
      'Повторяющихся номеров Telegram: 2, из них с разными правами: 1',
      `  ${id(7)}, ${id(8)}, ${id(9)}`,
    ]);
    expect(contents()).toEqual(before);
  });

  test.each([
    ['не модератор', person(1, ['AUTHOR'], { uuid: NUR_UUID })],
    ['записи нет', person(1, ['ADMIN'])],
  ])(`NUR_UUID: %s — предупреждение, код 0`, async (_, first) => {
    put(USERS, [first, person(3, ['ADMIN'])]);

    const { code, out } = await run([]);

    expect(code).toBe(0);
    expect(out.at(-1)).toContain(NUR_UUID);
    expect(out.at(-1)).toContain('скрипты');
  });

  test('обратно без модератора — не обещает, что бот запустится', async () => {
    put(USERS, [person(1, ['AUTHOR'], { uuid: NUR_UUID })]);
    await run(['--apply'], ['да']);

    const { code, out } = await run(['--rollback']);

    expect(code).toBe(0);
    expect(out.at(-1)).toContain('BOT_ADMIN_UUID');
    expect(out.at(-1)).not.toContain('бот запустится');
  });

  test('участники уже лежат — сказано, что файл заменится', async () => {
    put(USERS, OLD);
    put(MEMBERS, '[]');

    const { out } = await run([]);

    expect(out.join('\n')).toContain('будет заменён');
  });

  test('помеха — код 1, вопроса нет; в выводе uuid и поле, но не значение', async () => {
    put(USERS, [
      ...OLD.slice(0, 3),
      person(4, ['OWNER']),
      person(5, ['GUEST'], { telegramId: 'номер-строкой' }),
      person(6, ['GUEST'], { uuid: 'тайный uuid' }),
    ]);
    put('world.json', '{}');

    for (const args of [[], ['--apply']]) {
      const { code, out, err, asked } = await run(args, ['да']);

      expect(code).toBe(1);
      expect(asked).toEqual([]);
      expect(err).toEqual([
        'Переносить нельзя: 4',
        `  ${USERS}: ${id(4)}, roles — неизвестное значение`,
        `  ${USERS}: ${id(5)}, telegramId — не по схеме`,
        `  ${USERS}: индекс 5, uuid — не по схеме`,
        WORLD,
      ]);
      const said = [...out, ...err].join('\n');
      expect(said).not.toMatch(/тайн|secret|OWNER|777|номер-строкой/i);
    }
  });

  test('имён, ников и номеров нет ни в одном выводе', async () => {
    put(USERS, OLD);
    put(USERS, OLD, SNAPSHOT());
    const said: string[] = [];
    const say = async (args: string[]) => {
      const { out, err, asked } = await run(args, ['да']);
      said.push(...out, ...err, ...asked);
    };
    await say(['--apply']);
    await say(['--check', SNAPSHOT()]);
    put(USERS, [{ ...OLD[0], name: 'Тайное другое' }], SNAPSHOT());
    await say(['--check', SNAPSHOT()]);
    await say(['--rollback', '--apply']);
    put(USERS, '[{ "name": "Тайное');
    await say([]);

    expect(said.length).toBeGreaterThan(0);
    expect(said.join('\n')).not.toMatch(/тайн|secret|777/i);
  });
});

describe('запись', () => {
  test('--apply и «да» — оба файла, строка о каждом, сверка, код 0', async () => {
    put(USERS, OLD);

    const { code, out, asked } = await run(['--apply'], [' Да ']);

    expect(code).toBe(0);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain(dbDir());
    expect(out.slice(-3)).toEqual([
      `записано: ${MEMBERS}`,
      `записано: ${USERS}`,
      'Сверка сошлась: права, личка и прочие поля — как до переноса',
    ]);
  });

  test('повтор — нечего: код 0, вопроса нет, файлы те же', async () => {
    await splitDone();
    const before = contents();

    const { code, asked, out } = await run(['--apply'], ['да']);

    expect(code).toBe(0);
    expect(asked).toEqual([]);
    expect(out).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Перенос: роли и личка — из записей людей к участникам',
      'Людей: 9, из них прежнего вида: 0',
      'Модераторы: 2',
      `  ${NUR_UUID}`,
      `  ${id(3)}`,
      'Авторы: 3',
      `  ${id(2)}`,
      `  ${id(3)}`,
      `  ${id(8)}`,
      'Личка: open — 2, blocked — 2, неизвестна — 5',
      'Участников: 6, из них без человека: 0',
      'Повторяющихся номеров Telegram: 2, из них с разными правами: 1',
      `  ${id(7)}, ${id(8)}, ${id(9)}`,
      'Переносить нечего: записи уже нового вида. Те ли в них права и личка — --check <снимок>',
    ]);
    expect(contents()).toEqual(before);
  });

  test.each([[['--rollback', '--apply']], [['--apply', '--rollback']]])(
    '%j — записи людей прежние, участники не тронуты; повтор — нечего',
    async (args) => {
      await splitDone();
      const members = contents()[join(dbDir(), MEMBERS)];

      const { code, out } = await run(args, ['да']);

      expect(code).toBe(0);
      expect(out.filter((line) => line.startsWith('записано'))).toEqual([
        `записано: ${USERS}`,
      ]);
      expect(contents()[join(dbDir(), MEMBERS)]).toBe(members);
      const again = await run(args, ['да']);
      expect(again.code).toBe(0);
      expect(again.asked).toEqual([]);
      expect(again.out.at(-1)).toBe('Возвращать нечего: записи прежнего вида');
    },
  );

  test.each([
    ['нет', ['--apply']],
    ['', ['--apply']],
    ['д', ['--apply']],
    [null, ['--apply']],
    ['нет', ['--rollback', '--apply']],
    [null, ['--rollback', '--apply']],
  ])('ответ %p на %j — ничего не записано, код 1', async (answer, args) => {
    if (args.includes('--rollback')) await splitDone();
    else put(USERS, OLD);
    const before = contents();

    const { code, asked, out } = await run(
      args,
      answer === null ? [] : [answer],
    );

    expect(code).toBe(1);
    expect(asked).toHaveLength(1);
    expect(out.at(-1)).toBe('Ничего не записано.');
    expect(contents()).toEqual(before);
  });

  test('файл изменился, пока ждали ответа, — не записано, код 1', async () => {
    put(USERS, OLD);
    const changed = [...OLD, person(10, ['GUEST'])];

    const { code, err } = await run(['--apply'], [], {
      prompt: () => {
        put(USERS, changed);
        return 'да';
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual([
      'Ничего не записано: файлы изменились после предпросмотра — бот не остановлен? Проверь pm2 status и начни заново',
    ]);
    expect(contents()).toEqual({ [join(dbDir(), USERS)]: text(changed) });
  });

  test('помеха появилась, пока ждали ответа, — не записано, код 1', async () => {
    put(USERS, OLD);

    const { code, err } = await run(['--apply'], [], {
      prompt: () => {
        put('world.json', '{}');
        return 'да';
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual(['Ничего не записано, переносить нельзя: 1', WORLD]);
    expect(contents()[join(dbDir(), USERS)]).toBe(text(OLD));
  });

  test('файл испорчен после записи — сверка не сошлась: место, «верни снимок», код 1', async () => {
    put(USERS, OLD);

    const { code, err } = await run(['--apply'], ['да'], {
      log: (line) => {
        if (line !== `записано: ${USERS}`) return;
        const path = join(dbDir(), USERS);
        const rows = JSON.parse(readFileSync(path, 'utf8'));
        rows[3].nick = 'other';
        put(USERS, rows);
      },
    });

    expect(code).toBe(1);
    expect(err).toEqual([
      'Записано, но сверка не сошлась: 1',
      `  ${USERS}: ${id(4)}, nick — не то, что до переноса`,
      RESTORE,
    ]);
  });

  const intact = (done: string) =>
    `Записано до сбоя: ${done}. Файл людей прежний целиком: устрани причину и повтори команду`;

  test.each<{
    title: string;
    /** Ломает каталог перед запуском. */
    before?: () => void;
    /** Ломает сразу после строки «записано». */
    after?: () => void;
    at?: string;
    advice: string;
  }>([
    {
      title: 'на первом файле',
      // Вместо каталога участников файл: писать некуда.
      before: () => put('members', 'x'),
      advice: intact('ничего'),
    },
    {
      title: 'между файлами',
      at: MEMBERS,
      // Вместо каталога файл: временный файл записи рядом не создать.
      after: () => {
        rmSync(join(dbDir(), 'users'), { recursive: true });
        writeFileSync(join(dbDir(), 'users'), '');
      },
      advice: intact(MEMBERS),
    },
    {
      title: 'после файла людей, до сверки',
      at: USERS,
      after: () => {
        throw new Error('обрыв связи');
      },
      advice: `Файл людей записан, но не сверен. ${RESTORE}`,
    },
  ])(
    'запись сорвалась $title — код 1 и что делать',
    async ({ before, after, at, advice }) => {
      put(USERS, OLD);
      before?.();

      const { code, err } = await run(['--apply'], ['да'], {
        log: (line) => {
          if (line === `записано: ${at}`) after?.();
        },
      });

      expect(code).toBe(1);
      expect(err).toEqual([
        expect.stringMatching(/^Запись сорвалась: ./),
        advice,
      ]);
    },
  );
});

describe('--check', () => {
  test('после переноса — код 0, и со снимком; каталог прежний', async () => {
    await splitDone();
    const before = contents();

    const alone = await run(['--check']);
    const { code, out } = await run(['--check', SNAPSHOT()]);

    expect(alone.code).toBe(0);
    expect(alone.out).toEqual([
      `Каталог данных: ${dbDir()}`,
      'Оба файла годны. С тем, что было до переноса, не сверялись: --check <снимок>',
    ]);
    expect(code).toBe(0);
    expect(out).toEqual([
      `Каталог данных: ${dbDir()}`,
      `Снимок: ${SNAPSHOT()}`,
      'Сверка сошлась: права, личка и прочие поля — как в снимке',
    ]);
    expect(contents()).toEqual(before);
  });

  test('записи прежние — код 1', async () => {
    put(USERS, OLD);
    put(MEMBERS, '[]');

    expect((await run(['--check'])).code).toBe(1);
  });

  test('со снимком разошлось — код 1 и место; без снимка то же проходит', async () => {
    await splitDone();
    put(USERS, OLD.slice(0, 8), SNAPSHOT());

    expect((await run(['--check'])).code).toBe(0);
    const { code, err } = await run(['--check', SNAPSHOT()]);

    expect(code).toBe(1);
    expect(err).toEqual([
      'Сверка не сошлась: 1',
      `  ${USERS}: ${id(9)}, uuid — лишняя запись`,
    ]);
  });
});

describe('отказ до чтения данных', () => {
  test.each([
    [['--aply']],
    [['--dry-run']],
    [['да']],
    [['--apply', '--apply']],
    [['--apply', '--yes']],
    [['--check', '--apply']],
    [['--check', '']],
    [['--check', 'a', 'b']],
    [['--rollback', '--check']],
  ])('%j — код 1, порядок вызова, каталог прежний', async (args) => {
    put(USERS, OLD);
    const before = contents();

    const { code, out, err, asked } = await run(args, ['да']);

    expect(code).toBe(1);
    expect(out).toEqual([`Каталог данных: ${dbDir()}`]);
    expect(err).toEqual([USAGE]);
    expect(asked).toEqual([]);
    expect(contents()).toEqual(before);
  });

  test.each([undefined, ''])('DB_DIR %p — код 1', async (dir) => {
    const { io, out, err } = memoryIo(['да']);

    expect(await UserSplitScript.run(['--apply'], dir, io)).toBe(1);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('DB_DIR');
  });

  test('путь от текущего каталога — первой строкой полный', async () => {
    const { io, out } = memoryIo();

    await UserSplitScript.run([], 'нет-такого', io);

    expect(out[0]).toBe(`Каталог данных: ${join(process.cwd(), 'нет-такого')}`);
  });
});

// Умолчания `data` нет: запуск из корня без `DB_DIR` не должен тронуть живое.
test.each([[[]], [['--apply']], [['--rollback', '--apply']], [['--check']]])(
  'процесс без DB_DIR в каталоге со своим data/, %j — код 1, байты те же',
  async (args) => {
    put(USERS, OLD);
    const before = contents();
    const { DB_DIR: _, ...env } = process.env;

    const script = Bun.spawn([process.execPath, SCRIPT, ...args], {
      cwd: tmp().path,
      env,
      stdin: new Blob(['да\n']),
      stdout: 'pipe',
      stderr: 'pipe',
      timeout: 15_000,
    });
    const stderr = await new Response(script.stderr).text();

    expect(await script.exited).toBe(1);
    expect(stderr).toContain('DB_DIR');
    expect(contents()).toEqual(before);
  },
  20_000,
);

test('процесс с DB_DIR: --apply, «да» из ввода — перенесено, код 0', async () => {
  put(USERS, OLD);

  const script = Bun.spawn([process.execPath, SCRIPT, '--apply'], {
    cwd: tmp().path,
    env: { ...process.env, DB_DIR: dbDir() },
    stdin: new Blob(['да\n']),
    stdout: 'pipe',
    stderr: 'ignore',
    timeout: 15_000,
  });
  const stdout = await new Response(script.stdout).text();

  expect(await script.exited).toBe(0);
  expect(stdout.split('\n')[0]).toBe(`Каталог данных: ${dbDir()}`);
  expect(stdout).toContain('Сверка сошлась');
}, 20_000);
