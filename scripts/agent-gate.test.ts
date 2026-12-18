import { describe, expect, test } from 'bun:test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import {
  CheckSteps,
  changedPaths,
  DEFAULT_JOBS,
  dataKeeperHint,
  exec,
  FreshCopy,
  gateJobs,
  PhaseGate,
  parseStatus,
  tail,
} from './agent-gate';
import type { GateStep, RunOutput, StepRunner } from './agent-gate.types';

describe('parseStatus', () => {
  test('пути из git status -z, включая новые и удалённые', () => {
    const out = ' M backend/user/a.ts\0?? platform/core/b.ts\0 D x.md\0';
    expect(parseStatus(out)).toEqual([
      'backend/user/a.ts',
      'platform/core/b.ts',
      'x.md',
    ]);
  });

  test('переименование даёт оба пути', () => {
    const out = 'R  backend/user/new.ts\0platform/core/old.ts\0';
    expect(parseStatus(out)).toEqual([
      'backend/user/new.ts',
      'platform/core/old.ts',
    ]);
  });
});

describe('tail', () => {
  test('оставляет последние строки', () => {
    expect(tail('a\nb\nc\nd\n', 2)).toBe('c\nd');
  });

  test('короткий текст — без изменений', () => {
    expect(tail('a\nb', 10)).toBe('a\nb');
  });
});

describe('gateJobs', () => {
  test('AGENT_GATE_JOBS — целое ≥ 1', () => {
    expect(gateJobs({ AGENT_GATE_JOBS: '4' })).toBe(4);
  });

  test('не задано или неверное значение — DEFAULT_JOBS', () => {
    expect(gateJobs({})).toBe(DEFAULT_JOBS);
    expect(gateJobs({ AGENT_GATE_JOBS: '0' })).toBe(DEFAULT_JOBS);
    expect(gateJobs({ AGENT_GATE_JOBS: 'много' })).toBe(DEFAULT_JOBS);
  });
});

describe('exec', () => {
  test('код возврата и вывод команды', async () => {
    const ok = await exec(['bun', '-e', 'console.log("привет")'], '.');
    expect(ok).toEqual({ ok: true, output: 'привет\n\n' });
    const bad = await exec(
      ['bun', '-e', 'console.error("сбой"); process.exit(3)'],
      '.',
    );
    expect(bad.ok).toBe(false);
    expect(bad.output).toContain('сбой');
  });
});

describe('changedPaths', () => {
  test('чистое дерево — пусто, новый файл — его путь', async () => {
    using tmp = TempDir.create('agent-gate-git-');
    const root = tmp.path;
    await exec(['git', 'init', '-q'], root);
    expect(changedPaths(root)).toEqual([]);
    await mkdir(join(root, 'backend/a'), { recursive: true });
    await writeFile(join(root, 'backend/a/x.ts'), '');
    expect(changedPaths(root)).toEqual(['backend/a/x.ts']);
  });
});

describe('dataKeeperHint', () => {
  test.each([
    'platform/domain/src/stream/stream.state.ts',
    'platform/domain/src/wish/state.ts',
    'backend/wish/src/wish.repo.ts',
    'backend/user/src/user-json-repo.ts',
    'platform/domain/src/stream/content-snapshot.ts',
  ])(
    '%s — подсказка про data-keeper (docs/product/people/data-keeper.md)',
    (path) => {
      expect(dataKeeperHint([path])).toContain(
        'docs/product/people/data-keeper.md',
      );
    },
  );

  test.each([
    'platform/domain/src/stream/content-snapshot.test.ts',
    'backend/stream/src/get-module-snapshot.uc.ts',
  ])('%s — без подсказки', (path) => {
    expect(dataKeeperHint([path])).toBeUndefined();
  });

  test('без изменений — без подсказки; в тексте перечислены пути', () => {
    expect(dataKeeperHint([])).toBeUndefined();
    expect(
      dataKeeperHint(['a/x.state.ts', 'b/y.repo.ts', 'c/z.uc.ts']),
    ).toMatch(/a\/x\.state\.ts.*b\/y\.repo\.ts/);
  });
});

describe('CheckSteps', () => {
  const PARALLEL = 'bun run --parallel --no-exit-on-error';

  test('параллельный check — шаги по порядку: имя скрипта и команда `bun run <скрипт>`', () => {
    expect(
      new CheckSteps(`${PARALLEL} docs:gen:check lint test`).steps(),
    ).toEqual([
      { name: 'docs:gen:check', cmd: ['bun', 'run', 'docs:gen:check'] },
      { name: 'lint', cmd: ['bun', 'run', 'lint'] },
      { name: 'test', cmd: ['bun', 'run', 'test'] },
    ]);
  });

  test('check под замком — приставка замка не шаг', () => {
    expect(
      new CheckSteps(`bun scripts/heavy-run-lock.ts ${PARALLEL} lint test`)
        .steps()
        .map((s) => s.name),
    ).toEqual(['lint', 'test']);
  });

  test.each([
    'bun run a && bun run b',
    'bun run --parallel a b',
    `${PARALLEL}`,
    `${PARALLEL} a "b c"`,
    `${PARALLEL} a 'b'`,
    `CI=1 ${PARALLEL} a`,
    `${PARALLEL} a > out.txt`,
    `${PARALLEL} a; bun run b`,
    `${PARALLEL} a | bun run b`,
    `${PARALLEL} a & bun run b`,
  ])(
    'не параллельный check из имён скриптов — ошибка, шаг не портится молча: %s',
    (script) => {
      expect(() => new CheckSteps(script).steps()).toThrow();
    },
  );

  test('корневой check проекта разбирается и кончается тестами', async () => {
    const steps = (await CheckSteps.load(join(import.meta.dir, '..'))).steps();
    expect(steps.length).toBeGreaterThan(3);
    expect(steps.at(-1)?.name).toBe('test');
  });
});

describe('FreshCopy', () => {
  test('всё на месте — отчёт пуст', () => {
    expect(new FreshCopy(() => true).report()).toBe('');
  });

  test('ничего нет — все три пункта с командами', () => {
    const report = new FreshCopy(() => false).report();
    expect(report).toContain('node_modules — bun install');
    expect(report).toContain('.dmg/graph.json — bun run graph');
    expect(report).toContain('data/fixtures — bun run seed:fixtures');
  });

  test('чего нет — путь и команда в отчёте', () => {
    const report = new FreshCopy((p) => p === 'node_modules').report();
    expect(report).toContain('.dmg/graph.json — bun run graph');
    expect(report).toContain('data/fixtures — bun run seed:fixtures');
    expect(report).not.toContain('bun install');
  });
});

describe('PhaseGate', () => {
  const STEPS: GateStep[] = [
    { name: 'lint', cmd: ['bun', 'run', 'lint'] },
    { name: 'tslint', cmd: ['bun', 'run', 'tslint'] },
    { name: 'test', cmd: ['bun', 'run', 'test'] },
  ];
  const ok: RunOutput = { ok: true, output: '' };

  test('все зелёные — код 0, строка статуса по каждому шагу', async () => {
    const result = await new PhaseGate(STEPS, async () => ok).run();
    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    for (const step of STEPS) expect(result.stdout).toContain(step.name);
    expect(result.stdout).toContain('зелёный');
  });

  test('красный шаг не останавливает остальные: все запущены, код 2, хвост вывода', async () => {
    const started: string[] = [];
    const run: StepRunner = async (step) => {
      started.push(step.name);
      return step.name === 'lint'
        ? { ok: false, output: 'строка 1\nошибка biome' }
        : ok;
    };
    // jobs = 1: порядок строгий (test, lint, tslint), красный lint не последний
    const result = await new PhaseGate(STEPS, run, 1).run();
    expect(started).toEqual(['test', 'lint', 'tslint']);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('красный в lint');
    expect(result.stderr).toContain('ошибка biome');
    expect(result.stdout).toMatch(/КРАСНЫЙ\s+lint/);
    expect(result.stdout).toMatch(/ok\s+tslint/);
  });

  test('исключение раннера — красный шаг с сообщением, остальные идут', async () => {
    const run: StepRunner = async (step) => {
      if (step.name === 'lint') throw new Error('spawn ENOENT');
      return ok;
    };
    const result = await new PhaseGate(STEPS, run, 1).run();
    expect(result.code).toBe(2);
    expect(result.stdout).toMatch(/КРАСНЫЙ\s+lint/);
    expect(result.stdout).toMatch(/ok\s+tslint/);
    expect(result.stderr).toContain('spawn ENOENT');
  });

  test('шаги с одинаковым именем — результат каждого сохранён', async () => {
    const twin: GateStep[] = [
      { name: 'x', cmd: ['a'] },
      { name: 'x', cmd: ['b'] },
    ];
    const result = await new PhaseGate(
      twin,
      async (step) => (step.cmd[0] === 'b' ? { ok: false, output: 'b' } : ok),
      1,
    ).run();
    expect(result.code).toBe(2);
    expect(result.stdout.match(/ok\s+x/g)).toHaveLength(1);
    expect(result.stdout.match(/КРАСНЫЙ\s+x/g)).toHaveLength(1);
  });

  test('статус — в порядке check, а тяжёлый test стартует первым', async () => {
    const started: string[] = [];
    const result = await new PhaseGate(
      STEPS,
      async (step) => {
        started.push(step.name);
        return ok;
      },
      1,
    ).run();
    expect(started[0]).toBe('test');
    const lines = result.stdout.split('\n');
    expect(lines.findIndex((l) => l.includes('lint'))).toBeLessThan(
      lines.findIndex((l) => l.includes('test')),
    );
  });

  test('одновременно — не больше jobs шагов, запускаются все', async () => {
    let running = 0;
    let peak = 0;
    const done: string[] = [];
    const run: StepRunner = async (step) => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      done.push(step.name);
      return ok;
    };
    await new PhaseGate(STEPS, run, 2).run();
    expect(peak).toBe(2);
    expect(done).toHaveLength(STEPS.length);
  });
});
