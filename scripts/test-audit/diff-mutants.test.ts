import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Образцы ложной потерянной защиты и утечки поля в вид (ревью Т3 Ф4, Ф5): скрипт гоняется целиком, как в фазе, — на временном
// git-репо с базой и head; мутанты и прогоны — в копиях `--work` образца.

const SCRIPT = join(import.meta.dir, 'diff-mutants.ts');
/** Потолок теста: копии дерева, прогон без мутаций и по прогону на мутант. */
const TIMEOUT_MS = 60_000;

type Verdict = {
  rel: string;
  op: string;
  src: string;
  next: string;
  base: string;
};

/** Временный git-репо образца: фиксации файлов, прогон скрипта в нём. */
class SampleRepo {
  readonly root: string;
  private readonly work: string;

  constructor() {
    this.root = mkdtempSync(join(tmpdir(), 'diff-mutants-sample-'));
    this.work = join(this.root, '.work');
    this.git('init', '-q');
    // `docs:gen --check` скрипт зовёт на каждом выжившем — у образца снимка нет
    // node_modules в git: копия не ставит зависимости (`ScratchTree`)
    this.commit({
      'package.json': JSON.stringify({ scripts: { 'docs:gen': 'true' } }),
      '.gitignore': '.work/\n',
      'node_modules/.keep': '',
    });
  }

  /** Файлы поверх дерева и фиксация; SHA. */
  commit(files: Record<string, string>): string {
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(dirname(join(this.root, rel)), { recursive: true });
      writeFileSync(join(this.root, rel), text);
    }
    this.git('add', '-A', '-f');
    this.git('commit', '-q', '-m', 'образец');
    return this.git('rev-parse', 'HEAD').trim();
  }

  /** Прогон скрипта: stdout и выжившие на head. */
  audit(args: string[]): { out: string; verdicts: Verdict[] } {
    const p = Bun.spawnSync(
      [
        process.execPath,
        SCRIPT,
        '--layers',
        'backend/{m}/src',
        '--jobs',
        '1',
        '--work',
        this.work,
        ...args,
      ],
      { cwd: this.root, stdout: 'pipe', stderr: 'pipe' },
    );
    const out = p.stdout.toString() + p.stderr.toString();
    expect(p.exitCode, out).toBe(0);
    const lines = readFileSync(join(this.work, 'diff-mutants.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean);
    return { out, verdicts: lines.map((l) => JSON.parse(l) as Verdict) };
  }

  cleanup(): void {
    // копии — `git worktree` образца: уходят вместе с каталогом
    rmSync(this.root, { recursive: true, force: true });
  }

  private git(...args: string[]): string {
    const p = Bun.spawnSync(
      ['git', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
      { cwd: this.root, stdout: 'pipe', stderr: 'pipe' },
    );
    if (p.exitCode !== 0)
      throw new Error(`git ${args.join(' ')}: ${p.stderr.toString()}`);
    return p.stdout.toString();
  }
}

describe('diff-mutants: сосед-метод, новый в фазе', () => {
  let repo: SampleRepo;

  beforeEach(() => {
    repo = new SampleRepo();
  });

  afterEach(() => repo.cleanup());

  const BASE_DOOR = `export class Door {
  constructor(private readonly open: boolean) {}
  isOpen(): boolean {
    return this.open;
  }
}

export const label = (door: Door) => (door.isOpen() ? 'открыта' : 'закрыта');
`;
  const HEAD_DOOR = `export class Door {
  constructor(
    private readonly open: boolean,
    private readonly bolted = false,
  ) {}
  isOpen(): boolean {
    return this.open;
  }
  isLocked(): boolean {
    return !this.open && this.bolted;
  }
}

export const label = (door: Door) => (door.isOpen() ? 'открыта' : 'закрыта');
export const locked = (door: Door) => door.isLocked();
`;
  const DOOR_TEST = `import { expect, test } from 'bun:test';
import { Door, label } from './door';
test('закрытая дверь', () => {
  expect(label(new Door(false))).toBe('закрыта');
});
`;

  test(
    '«признак → соседний» с методом, которого нет на базе, — «нет имени на базе», потерянных защит 0',
    () => {
      const base = repo.commit({
        'backend/x/src/door.ts': BASE_DOOR,
        'backend/x/src/door.test.ts': DOOR_TEST,
      });
      repo.commit({ 'backend/x/src/door.ts': HEAD_DOOR });

      const { out, verdicts } = repo.audit([
        '--base',
        base,
        '--modules',
        'x',
        '--ops',
        'признак',
      ]);

      const onLabel = verdicts.filter(
        (v) =>
          v.next ===
          "export const label = (door: Door) => (door.isLocked() ? 'открыта' : 'закрыта');",
      );
      expect(
        onLabel.map((v) => v.base),
        out,
      ).toEqual(['нет имени']);
      expect(
        verdicts.filter((v) => v.base === 'убит'),
        out,
      ).toEqual([]);
      expect(out).toContain('убиты на базе (потерянная защита): 0');
    },
    TIMEOUT_MS,
  );

  // Ревью: имя мутанта есть на базе в другом файле — мутант там исполняется,
  // удалённый в фазе тест — настоящая потерянная защита, не «нет имени».
  test(
    'сосед есть на базе в другом файле, тест удалён в фазе — «убит на базе»',
    () => {
      const DOOR = `export class Door {
  constructor(private readonly open: boolean) {}
  isOpen(): boolean {
    return this.open;
  }
  isLocked(): boolean {
    return false;
  }
}
`;
      const LABEL = `import type { Door } from './door';

export const label = (door: Door) => (door.isOpen() ? 'открыта' : 'закрыта');
`;
      const base = repo.commit({
        'backend/x/src/door.ts': DOOR,
        'backend/x/src/label.ts': LABEL,
        'backend/x/src/label.test.ts': `import { expect, test } from 'bun:test';
import { Door } from './door';
import { label } from './label';
test('открытая дверь', () => {
  expect(label(new Door(true))).toBe('открыта');
});
`,
      });
      repo.commit({
        'backend/x/src/label.ts': `${LABEL}export const locked = (door: Door) => door.isLocked();
`,
        'backend/x/src/label.test.ts': `import { expect, test } from 'bun:test';
import { Door } from './door';
import { label } from './label';
test('закрытая дверь', () => {
  expect(label(new Door(false))).toBe('закрыта');
});
`,
      });

      const { out, verdicts } = repo.audit([
        '--base',
        base,
        '--modules',
        'x',
        '--ops',
        'признак',
        '--only',
        'label.ts',
      ]);

      const onLabel = verdicts.filter(
        (v) =>
          v.next ===
          "export const label = (door: Door) => (door.isLocked() ? 'открыта' : 'закрыта');",
      );
      expect(
        onLabel.map((v) => v.base),
        out,
      ).toEqual(['убит']);
    },
    TIMEOUT_MS,
  );
});

describe('diff-mutants: имя из деструктуризации с ...rest', () => {
  let repo: SampleRepo;

  beforeEach(() => {
    repo = new SampleRepo();
  });

  afterEach(() => repo.cleanup());

  const VIEW = `export type State = { notes: string[]; secret: string; title: string };

export const view = (state: State) => {
  const { notes, secret, ...rest } = state;
  return { ...rest, count: notes.length };
};
`;
  const COUNT_TEST = `import { expect, test } from 'bun:test';
import { view } from './view';
test('число заметок', () => {
  expect(view({ notes: ['a'], secret: 's', title: 't' }).count).toBe(1);
});
`;
  const VIEW_TEST = `import { expect, test } from 'bun:test';
import { view } from './view';
test('вид без секрета', () => {
  expect(view({ notes: ['a'], secret: 's', title: 't' })).toEqual({ title: 't', count: 1 });
});
`;
  const LEAK = '  const { notes, ...rest } = state;';

  const audit = (testText: string) => {
    const base = repo.commit({
      'backend/y/src/view.ts': VIEW,
      'backend/y/src/view.test.ts': testText,
    });
    return repo.audit([
      '--base',
      base,
      '--modules',
      'y',
      '--ops',
      'деструктуризации',
    ]);
  };

  test(
    'без теста вида мутант «убрать secret» жив на head',
    () => {
      const { out, verdicts } = audit(COUNT_TEST);

      expect(
        verdicts.filter((v) => v.next === LEAK).map((v) => v.op),
        out,
      ).toEqual(['убрать имя из деструктуризации']);
    },
    TIMEOUT_MS,
  );

  test(
    'с тестом вида тот же мутант убит на head',
    () => {
      const { out, verdicts } = audit(VIEW_TEST);

      expect(out).toMatch(/мутантов: [1-9]/);
      expect(
        verdicts.filter((v) => v.next === LEAK),
        out,
      ).toEqual([]);
    },
    TIMEOUT_MS,
  );

  test(
    'многострочная форма: без теста вида мутант «убрать secret» жив на head',
    () => {
      const base = repo.commit({
        'backend/y/src/view.ts': `export type State = { notes: string[]; secret: string; title: string };

export const view = (state: State) => {
  const {
    notes,
    secret,
    ...rest
  } = state;
  return { ...rest, count: notes.length };
};
`,
        'backend/y/src/view.test.ts': COUNT_TEST,
      });

      const { out, verdicts } = repo.audit([
        '--base',
        base,
        '--modules',
        'y',
        '--ops',
        'деструктуризации',
      ]);

      expect(
        verdicts
          .filter((v) => v.src === '    secret,' && v.next === '')
          .map((v) => v.op),
        out,
      ).toEqual(['убрать имя из деструктуризации']);
    },
    TIMEOUT_MS,
  );
});
