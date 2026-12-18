import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import { HeavyRunLock, ProcLocks } from './heavy-run-lock';

const CLI = join(import.meta.dir, 'heavy-run-lock.ts');
/** Предел ожидания вложенного захвата: повис — `timeout` даёт код 124, а не вечный тест */
const HANG_LIMIT = '4';

describe('HeavyRunLock.path', () => {
  test('имя замка — из привязки к среде', () => {
    expect(HeavyRunLock.path({ HEAVY_RUN_LOCK: '/x/heavy.lock' })).toBe(
      '/x/heavy.lock',
    );
  });

  test.each([{}, { HEAVY_RUN_LOCK: '' }])(
    'без привязки — запасное: %p',
    (env) => {
      expect(HeavyRunLock.path(env)).toBe('/tmp/open-school-check.lock');
    },
  );
});

describe('ProcLocks', () => {
  const LOCKS = [
    '1: POSIX  ADVISORY  WRITE 100 08:04:555 0 EOF',
    '2: FLOCK  ADVISORY  WRITE 200 08:04:555 0 EOF',
    '2: -> FLOCK  ADVISORY  WRITE 300 08:04:555 0 EOF',
    '3: FLOCK  ADVISORY  WRITE 400 08:05:555 0 EOF',
    '4: FLOCK  ADVISORY  WRITE 500 103:02:777 0 EOF',
  ].join('\n');
  const procs = new ProcLocks((path) =>
    path === '/proc/locks'
      ? LOCKS
      : (
          {
            '/proc/50/status': 'Name:\tbun\nPPid:\t40\n',
            '/proc/40/status': 'Name:\tflock\nPPid:\t1\n',
            '/proc/1/status': 'Name:\tsystemd\nPPid:\t0\n',
          } as Record<string, string>
        )[path],
  );

  test('держатели — только flock на этом файле, без ждущих и posix-замков', () => {
    expect(procs.holders({ major: 8, minor: 4, inode: 555 })).toEqual([200]);
  });

  test('устройство в /proc/locks — шестнадцатеричное', () => {
    expect(procs.holders({ major: 0x103, minor: 2, inode: 777 })).toEqual([
      500,
    ]);
  });

  test('предки — цепочка PPid до корня; вышедший процесс обрывает цепочку', () => {
    expect(procs.ancestors(50)).toEqual([40, 1]);
    expect(procs.ancestors(60)).toEqual([]);
  });

  test('без /proc — нет ни держателей, ни предков', () => {
    const none = new ProcLocks(() => undefined);
    expect(none.holders({ major: 8, minor: 4, inode: 555 })).toEqual([]);
    expect(none.ancestors(50)).toEqual([]);
  });
});

describe('HeavyRunLock', () => {
  let dir: TempDir;
  let lock: string;

  beforeEach(() => {
    dir = TempDir.create('heavy-run-lock-');
    lock = dir.file('heavy.lock');
    writeFileSync(lock, '');
  });

  afterEach(() => dir.dispose());

  /** Этот процесс — потомок pid 40; flock на файле замка держит `holder` */
  const heldBy = (holder: number) => {
    const { dev, ino } = statSync(lock);
    const major = Math.floor(Number(dev) / 256) & 0xfff;
    const minor = Number(dev) & 0xff;
    const id = `${major.toString(16)}:${minor.toString(16)}:${ino}`;
    return new ProcLocks(
      (path) =>
        ({
          '/proc/locks': `1: FLOCK  ADVISORY  WRITE ${holder} ${id} 0 EOF`,
          [`/proc/${process.pid}/status`]: 'PPid:\t40\n',
          '/proc/40/status': 'PPid:\t0\n',
        })[path],
    );
  };

  test('замок держит предок — held: второй захват того же файла повесил бы прогон', () => {
    expect(new HeavyRunLock(lock, 'flock', heldBy(40)).plan()).toBe('held');
  });

  test('замок держит не предок или никто — take', () => {
    expect(new HeavyRunLock(lock, 'flock', heldBy(41)).plan()).toBe('take');
    const free = new HeavyRunLock(
      lock,
      'flock',
      new ProcLocks(() => undefined),
    );
    expect(free.plan()).toBe('take');
  });

  test('нет flock — none: команда идёт без замка, код — её', async () => {
    const said: string[] = [];
    const bare = new HeavyRunLock(
      lock,
      null,
      new ProcLocks(() => undefined),
      {},
      (line) => said.push(line),
    );
    expect(bare.plan()).toBe('none');
    expect(await bare.run(['sh', '-c', 'exit 4'])).toBe(4);
    expect(said.join()).toContain('flock нет в PATH');
  });

  test('метка в среде — held и без /proc: обёртка выше уже держит этот замок', () => {
    const noProc = new ProcLocks(() => undefined);
    const marked = (held: string) =>
      new HeavyRunLock(lock, 'flock', noProc, { HEAVY_RUN_LOCK_HELD: held });
    expect(marked(lock).plan()).toBe('held');
    expect(marked(dir.file('other.lock')).plan()).toBe('take');
  });
});

describe('bun scripts/heavy-run-lock.ts <команда>', () => {
  let dir: TempDir;
  let env: Record<string, string | undefined>;

  beforeEach(() => {
    dir = TempDir.create('heavy-run-cli-');
    env = { ...process.env, HEAVY_RUN_LOCK: dir.file('heavy.lock') };
  });

  afterEach(() => dir.dispose());

  const run = async (cmd: string[]) => {
    const proc = Bun.spawn(cmd, { env, stdout: 'pipe', stderr: 'pipe' });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    return { stdout, stderr, code };
  };

  test('чужой прогон держит замок — команда говорит, что ждёт, и идёт после его конца', async () => {
    const go = dir.file('go');
    const mark = dir.file('released');
    const holder = Bun.spawn(
      [
        'flock',
        env.HEAVY_RUN_LOCK as string,
        'sh',
        '-c',
        `echo held; while [ ! -f ${go} ]; do sleep 0.02; done; echo released > ${mark}`,
      ],
      { stdout: 'pipe' },
    );
    const held = holder.stdout.getReader();
    expect(new TextDecoder().decode((await held.read()).value)).toContain(
      'held',
    );

    const proc = Bun.spawn(['bun', CLI, 'cat', mark], {
      env,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    // Держатель отпускает замок, только когда обёртка сказала, что ждёт: без опоры на время
    const said = proc.stderr.getReader();
    let stderr = '';
    while (!stderr.includes('жду замок')) {
      const { value, done } = await said.read();
      if (done) break;
      stderr += new TextDecoder().decode(value);
    }
    expect(stderr).toContain('жду замок');
    writeFileSync(go, '');

    expect(await new Response(proc.stdout).text()).toBe('released\n');
    expect(await proc.exited).toBe(0);
    expect(await holder.exited).toBe(0);
  });

  test('команда под взятым замком получает метку HEAVY_RUN_LOCK_HELD', async () => {
    const out = await run([
      'bun',
      CLI,
      'sh',
      '-c',
      'printf %s "$HEAVY_RUN_LOCK_HELD"',
    ]);
    expect(out).toMatchObject({ code: 0, stdout: env.HEAVY_RUN_LOCK });
  });

  test('внешний flock того же замка — прогон не виснет', async () => {
    const out = await run([
      'timeout',
      HANG_LIMIT,
      'flock',
      env.HEAVY_RUN_LOCK as string,
      'bun',
      CLI,
      'echo',
      'inner',
    ]);
    expect(out).toMatchObject({ code: 0, stdout: 'inner\n' });
  });

  test('обёртка внутри обёртки (шаг test внутри check) — не виснет', async () => {
    const out = await run([
      'timeout',
      HANG_LIMIT,
      'bun',
      CLI,
      'bun',
      CLI,
      'echo',
      'inner',
    ]);
    expect(out).toMatchObject({ code: 0, stdout: 'inner\n' });
  });

  test('код выхода — команды', async () => {
    expect((await run(['bun', CLI, 'sh', '-c', 'exit 3'])).code).toBe(3);
  });

  test('без команды — ошибка с подсказкой, код 2', async () => {
    const out = await run(['bun', CLI]);
    expect(out.code).toBe(2);
    expect(out.stderr).toContain('heavy-run-lock.ts <команда');
  });
});

describe('тяжёлые прогоны проекта идут под замком', () => {
  test.each(['check', 'test'])(
    'скрипт %s корневого package.json — через замок',
    async (name) => {
      const pkg = JSON.parse(
        await readFile(join(import.meta.dir, '..', 'package.json'), 'utf8'),
      );
      expect(pkg.scripts[name]).toStartWith(`${HeavyRunLock.PREFIX} `);
    },
  );
});
