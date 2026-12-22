import {
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';

const SCRIPT = join(import.meta.dir, 'release.sh');

// Тест — десятки процессов git и bun: под нагрузкой полного гейта 5 с мало.
setDefaultTimeout(30_000);

/**
 * Временный репозиторий с локальным `origin`: настоящий скрипт выпуска идёт
 * целиком, наружу ничего не уходит. `check` в нём — заглушка.
 * История: `v0.1.0` в `main`, следом в `main` — невыпущенная фича.
 */
class ReleaseRepo {
  private readonly env: Record<string, string | undefined>;

  constructor(
    private readonly work: string,
    private readonly origin: string,
  ) {
    const inherited = Object.entries(process.env).filter(
      ([name]) => !name.startsWith('GIT_'),
    );
    this.env = {
      ...Object.fromEntries(inherited),
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    };
    mkdirSync(work);
    this.git('init', '-q', '-b', 'main');
    this.git('init', '-q', '--bare', '-b', 'main', origin);
    this.git('remote', 'add', 'origin', origin);
    this.setCheck('true');
    this.commit('CHANGELOG.md', '## [0.1.0]\n## [0.1.1]\n## [0.2.0]\n');
    this.git('tag', '-a', 'v0.1.0', '-m', 'v0.1.0');
    this.git('push', '-q', 'origin', 'main', '--follow-tags');
    this.commit('feature.txt', 'незаконченная фича');
  }

  git(...args: string[]): string {
    const run = Bun.spawnSync(['git', ...args], {
      cwd: this.work,
      env: this.env,
    });
    if (!run.success) throw new Error(`git ${args}: ${run.stderr}`);
    return run.stdout.toString().trim();
  }

  commit(file: string, text: string): void {
    writeFileSync(join(this.work, file), text);
    this.git('add', '.');
    this.git('commit', '-q', '-m', file);
  }

  dirty(): void {
    writeFileSync(join(this.work, 'draft.txt'), 'черновик');
  }

  setCheck(command: string): void {
    const pkg = { name: 'x', version: '0.1.0', scripts: { check: command } };
    this.commit('package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  }

  /** Ветка срочного исправления от `from` с одним коммитом */
  hotfix(from = 'v0.1.0'): void {
    this.git('checkout', '-q', '-b', 'hotfix-crash', from);
    this.commit('fix.txt', 'исправление');
  }

  release(...args: string[]) {
    const run = Bun.spawnSync(['bash', SCRIPT, ...args], {
      cwd: this.work,
      env: this.env,
    });
    return { code: run.exitCode, out: `${run.stdout}${run.stderr}` };
  }

  /** `origin` отвергает теги, ветки принимает */
  rejectTags(): void {
    writeFileSync(
      join(this.origin, 'hooks', 'update'),
      '#!/bin/sh\ncase "$1" in refs/tags/*) exit 1 ;; esac\n',
      { mode: 0o755 },
    );
  }

  acceptTags(): void {
    rmSync(join(this.origin, 'hooks', 'update'));
  }

  /** Коммит в `origin/main` с другой машины: здесь о нём ещё не знают */
  commitElsewhere(): void {
    const tree = this.git('rev-parse', 'origin/main^{tree}');
    const args = ['commit-tree', tree, '-p', 'origin/main', '-m', 'чужой'];
    const known = this.git('rev-parse', 'origin/main');
    this.git('push', '-q', 'origin', `${this.git(...args)}:refs/heads/main`);
    this.git('update-ref', 'refs/remotes/origin/main', known);
  }

  /** Что опубликовано: ветки и теги `origin` */
  published(): string[] {
    return this.git('ls-remote', '--refs', this.origin)
      .split('\n')
      .map((line) => line.split('\t')[1] ?? '');
  }

  /** Всё, что выпуск мог бы изменить */
  state(): string {
    return [
      this.git('rev-parse', 'HEAD'),
      this.git('status', '--porcelain'),
      this.git('tag'),
      ...this.published(),
    ].join('\n');
  }
}

describe('scripts/release.sh', () => {
  const dir = useTempDir('release-');
  let repo: ReleaseRepo;

  beforeEach(() => {
    repo = new ReleaseRepo(dir().file('work'), dir().file('origin.git'));
  });

  /** Отказ: код 1, причина названа, ничего не тронуто */
  const expectRefusal = (args: string[], reason: string) => {
    const before = repo.state();
    const { code, out } = repo.release(...args);
    expect(out).toContain(reason);
    expect(code).toBe(1);
    expect(repo.state()).toBe(before);
  };

  describe('--hotfix', () => {
    const HOTFIX = ['0.1.1', 'падение на старте', '--hotfix'];

    test('выпускает ветку от тега: уходят ветка и тег, main — нет', () => {
      const main = repo.git('rev-parse', 'origin/main');
      repo.hotfix();
      const { code, out } = repo.release(...HOTFIX);

      expect(out).toContain('git merge hotfix-crash');
      expect(out).toMatch(/[0-9a-f]{7,} fix\.txt/);
      expect(code).toBe(0);
      expect(repo.published()).toEqual([
        'refs/heads/hotfix-crash',
        'refs/heads/main',
        'refs/tags/v0.1.0',
        'refs/tags/v0.1.1',
      ]);
      expect(repo.git('ls-remote', 'origin', 'main')).toStartWith(main);
      expect(repo.git('show', 'v0.1.1:package.json')).toContain('"0.1.1"');
      expect(repo.git('ls-tree', '--name-only', 'v0.1.1')).not.toContain(
        'feature.txt',
      );
    });

    test('второе срочное подряд — от предыдущего патча', () => {
      repo.hotfix();
      repo.release(...HOTFIX);
      repo.commit('fix2.txt', 'ещё');
      expect(
        repo.release('0.1.2', 'ещё', '--hotfix', '--no-changelog').code,
      ).toBe(0);
    });

    test('из main — отказ', () => {
      expectRefusal(HOTFIX, 'ветки от тега');
    });

    test('без ветки (detached) — отказ', () => {
      repo.git('checkout', '-q', '--detach', 'v0.1.0');
      expectRefusal(HOTFIX, 'ветки от тега');
    });

    test('ветка унесла бы невыпущенное из main — отказ', () => {
      repo.hotfix('main');
      expectRefusal(HOTFIX, 'невыпущенное из main');
    });

    test('локальный main отстал — невыпущенное видно по origin/main', () => {
      repo.git('push', '-q', 'origin', 'main');
      repo.hotfix('main');
      repo.git('branch', '-f', 'main', 'v0.1.0');
      expectRefusal(HOTFIX, 'невыпущенное из main');
    });

    test('невыпущенное из main при двух общих предках — отказ', () => {
      repo.git('checkout', '-q', '-b', 'topic', 'v0.1.0');
      repo.commit('topic.txt', 'фича');
      repo.git('checkout', '-q', 'main');
      repo.git('merge', '-q', '--no-edit', 'topic');
      repo.hotfix();
      repo.release(...HOTFIX);
      repo.git('checkout', '-q', 'main');
      repo.git('merge', '-q', '--no-edit', 'hotfix-crash');
      repo.git('checkout', '-q', 'hotfix-crash');
      repo.git('merge', '-q', '--no-edit', 'topic');
      expectRefusal(
        ['0.1.2', 'x', '--hotfix', '--no-changelog'],
        'невыпущенное из main',
      );
    });

    test('в ветке нет исправления — отказ', () => {
      repo.git('checkout', '-q', '-b', 'hotfix-crash', 'v0.1.0');
      expectRefusal(HOTFIX, 'нет коммитов');
    });

    test('есть тег новее основы — предупреждение, не отказ', () => {
      repo.release('0.2.0', 'фича');
      repo.hotfix();
      const { code, out } = repo.release(...HOTFIX);
      expect(out).toContain('новее основы: v0.2.0');
      expect(code).toBe(0);
    });

    test('ветка названа как тег — уходят оба', () => {
      repo.hotfix();
      repo.git('branch', '-m', 'v0.1.1');
      expect(repo.release(...HOTFIX).code).toBe(0);
      expect(repo.published()).toContain('refs/heads/v0.1.1');
      expect(repo.published()).toContain('refs/tags/v0.1.1');

      repo.commit('fix2.txt', 'ещё');
      const next = ['0.1.2', 'ещё', '--hotfix', '--no-changelog'];
      const { code, out } = repo.release(...next);
      expect(out).not.toContain('новее основы');
      expect(code).toBe(0);
    });

    test('push сорвался — не ушло ничего; отмена из подсказки даёт повторить', () => {
      repo.hotfix();
      const before = repo.state();
      repo.rejectTags();
      const { code, out } = repo.release(...HOTFIX);
      expect(code).toBe(1);
      expect(repo.published()).not.toContain('refs/heads/hotfix-crash');

      const undo = out.match(/git tag -d (\S+) && git reset --keep (\S+)/);
      repo.git('tag', '-d', undo?.[1] ?? '');
      repo.git('reset', '-q', '--keep', undo?.[2] ?? '');
      expect(repo.state()).toBe(before);
      repo.acceptTags();
      expect(repo.release(...HOTFIX).code).toBe(0);
    });

    test('ветку с тем же именем удалили в origin — не мешает', () => {
      repo.hotfix();
      repo.commit('old.txt', 'прежняя ветка');
      repo.git('push', '-q', 'origin', 'hotfix-crash');
      const old = repo.git('rev-parse', 'HEAD');
      repo.git('push', '-q', 'origin', ':hotfix-crash');
      repo.git('update-ref', 'refs/remotes/origin/hotfix-crash', old);
      repo.git('reset', '-q', '--hard', 'HEAD~1');
      expect(repo.release(...HOTFIX).code).toBe(0);
    });

    test('версия — не следующий патч выпущенной — отказ', () => {
      repo.hotfix();
      expectRefusal(['0.2.0', 'x', '--hotfix'], 'патч');
      expectRefusal(['0.1.5', 'x', '--hotfix'], 'v0.1.4');
    });

    test('ветка в origin ушла вперёд — отказ до тега', () => {
      repo.hotfix();
      repo.commit('other.txt', 'коммит с другой машины');
      repo.git('push', '-q', 'origin', 'hotfix-crash');
      repo.git('reset', '-q', '--hard', 'HEAD~1');
      expectRefusal(HOTFIX, 'origin/hotfix-crash');
    });

    test('красный check — отказ', () => {
      repo.hotfix();
      repo.setCheck('false');
      expectRefusal(HOTFIX, 'check красный');
    });
  });

  describe('из main', () => {
    test('уходят main и тег', () => {
      expect(repo.release('0.2.0', 'фича').code).toBe(0);
      expect(repo.git('ls-remote', 'origin', 'main')).toStartWith(
        repo.git('rev-parse', 'HEAD'),
      );
      expect(repo.published()).toContain('refs/tags/v0.2.0');
    });

    test('push сорвался — main тоже не ушёл', () => {
      const main = repo.git('rev-parse', 'origin/main');
      repo.rejectTags();
      expect(repo.release('0.2.0', 'фича').code).toBe(1);
      expect(repo.git('ls-remote', 'origin', 'main')).toStartWith(main);
    });

    test('main отстал от origin — отказ', () => {
      repo.commitElsewhere();
      expectRefusal(['0.2.0', 'фича'], 'origin/main содержит');
    });

    test('грязное дерево, занятый тег, нет секции CHANGELOG — отказ', () => {
      expectRefusal(['0.1.0', 'x'], 'уже существует');
      expectRefusal(['0.3.0', 'x'], 'нет секции');
      repo.dirty();
      expectRefusal(['0.2.0', 'x'], 'незакоммиченные');
    });

    test('срочный выпуск не перенесён в main — отказ; после слияния — можно', () => {
      repo.hotfix();
      repo.release('0.1.1', 'x', '--hotfix');
      repo.git('checkout', '-q', 'main');
      expectRefusal(['0.2.0', 'фича'], 'v0.1.1');

      repo.git('merge', '-q', '--no-edit', 'hotfix-crash');
      expect(repo.release('0.2.0', 'фича').code).toBe(0);
    });

    test('с другой ветки без --hotfix — отказ', () => {
      repo.hotfix();
      expectRefusal(['0.1.1', 'x'], '--hotfix');
    });
  });

  describe('--dry-run', () => {
    test('проходит гейты и ничего не меняет — в обоих режимах', () => {
      const inMain = repo.state();
      expect(repo.release('0.2.0', 'фича', '--dry-run').code).toBe(0);
      expect(repo.state()).toBe(inMain);

      repo.hotfix();
      const inHotfix = repo.state();
      const { code, out } = repo.release('0.1.1', 'x', '--hotfix', '--dry-run');
      expect(out).toContain('refs/heads/hotfix-crash refs/tags/v0.1.1');
      expect(code).toBe(0);
      expect(repo.state()).toBe(inHotfix);
    });

    test('вместо описания — остаётся флагом, а не выпускает', () => {
      const before = repo.state();
      expect(repo.release('0.2.0', '--dry-run').code).toBe(0);
      expect(repo.state()).toBe(before);
    });

    test('неизвестный флаг — отказ', () => {
      expectRefusal(['0.2.0', 'x', '--dryrun'], '--dryrun');
    });
  });
});
