import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Временный репозиторий с локальным `origin` для тестов скриптов выпуска и
 * выкатки: наружу ничего не уходит, настройки git машины не читаются.
 */
export class TempGitRepo {
  protected readonly env: Record<string, string | undefined>;

  constructor(
    protected readonly work: string,
    protected readonly origin: string,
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

  /** Код и весь вывод настоящего скрипта, запущенного в репозитории */
  protected bash(...args: string[]) {
    const run = Bun.spawnSync(['bash', ...args], {
      cwd: this.work,
      env: this.env,
    });
    return { code: run.exitCode, out: `${run.stdout}${run.stderr}` };
  }
}
