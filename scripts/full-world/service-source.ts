import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { SourceSpec } from './full-world.types';

const VERSION = /^v?(\d+\.\d+\.\d+(?:-[\w.]+)?)$/;
const COMMIT = /^[0-9a-f]{7,40}$/;

/** Код `git ls-remote --exit-code`, когда такого тега нет. */
const NO_TAG = 2;

/** Что можно знать git и bun: ни токенов, ни адресов из `.env`. */
const KNOWN = ['HOME', 'PATH', 'USER', 'LANG', 'SSH_AUTH_SOCK'] as const;

/**
 * Исходник сервиса на версии, что стоит в каталоге Bun, или на названной.
 * В пакете из `node_modules` точек входа нет, на теге — тоже: тег несёт состав
 * пакета, исходник версии — его второй родитель. В каталоге коммит — соседа ещё
 * не выпустили — он и есть исходник.
 */
export class ServiceSource {
  constructor(
    private readonly cache: string,
    private readonly say: (text: string) => void,
    private readonly signal?: AbortSignal,
  ) {}

  /** Откуда взять пакет `name`; `version` — вместо каталожной. */
  static of(
    catalog: Readonly<Record<string, string>>,
    name: string,
    version?: string,
  ): SourceSpec {
    const entry = catalog[name];
    if (entry === undefined) throw new Error(`Мир: ${name} нет в каталоге Bun`);
    const [address = '', rev = ''] = entry.replace(/^git\+/, '').split('#');
    const isCommit = COMMIT.test(rev);
    if (!isCommit && !VERSION.test(rev)) {
      throw new Error(`Мир: у ${name} в каталоге не тег и не коммит`);
    }
    if (isCommit && version === undefined) {
      return { name, address, rev, isTag: false };
    }
    const wanted = VERSION.exec(version ?? rev)?.[1];
    if (wanted === undefined) {
      throw new Error(`Мир: «${version}» — не версия ${name}, ждём 1.2.3`);
    }
    return { name, address, rev: `v${wanted}`, isTag: true };
  }

  /** Каталог исходника с зависимостями; готовый берётся из кеша. */
  async dir(wanted: SourceSpec): Promise<string> {
    const { name, rev } = wanted;
    const ready = join(this.cache, `${name}-${rev}`);
    if (existsSync(ready)) return ready;
    this.say(`${name} ${rev}: беру исходник`);
    // Кеш появляется целиком; рядом может качать другой прогон — имя своё
    const part = `${ready}.part-${process.pid}`;
    mkdirSync(this.cache, { recursive: true });
    try {
      await this.take(wanted, part);
      await this.run(
        [process.execPath, 'install', '--frozen-lockfile', '--silent'],
        part,
      );
      if (!existsSync(ready)) renameSync(part, ready);
    } finally {
      rmSync(part, { recursive: true, force: true });
    }
    return ready;
  }

  private async take(wanted: SourceSpec, part: string): Promise<void> {
    const { address, rev, isTag } = wanted;
    const clone = ['git', 'clone', '--quiet'];
    if (isTag) {
      await this.mustHave(wanted);
      clone.push('--depth', '2', '--branch', rev);
    }
    await this.run([...clone, address, part], this.cache);
    const source = isTag ? `${rev}^2` : rev;
    await this.run(['git', 'checkout', '--quiet', source], part);
  }

  /** Версии нет — отказ своими словами, а не выводом git. */
  private async mustHave({ name, address, rev }: SourceSpec): Promise<void> {
    const ask = ['git', 'ls-remote', '--exit-code', '--tags', address];
    const { code, stderr } = await this.spawn([...ask, rev], this.cache);
    if (code === NO_TAG) {
      throw new Error(`Мир: у ${name} нет версии ${rev.slice(1)}`);
    }
    if (code !== 0) throw new Error(`Мир: ${name} не достать\n${stderr}`);
  }

  private async run(command: string[], cwd: string): Promise<void> {
    const { code, stderr } = await this.spawn(command, cwd);
    if (code !== 0) {
      throw new Error(`Мир: «${command.join(' ')}» не вышло\n${stderr}`);
    }
  }

  private async spawn(command: string[], cwd: string) {
    this.signal?.throwIfAborted();
    const env: Record<string, string> = {};
    for (const name of KNOWN) {
      const value = process.env[name];
      if (value !== undefined) env[name] = value;
    }
    const proc = Bun.spawn(command, {
      cwd,
      env: { ...env, GIT_TERMINAL_PROMPT: '0' },
      stdin: 'ignore',
      stdout: 'ignore',
      stderr: 'pipe',
      signal: this.signal,
    });
    const stderr = await new Response(proc.stderr).text();
    const code = await proc.exited;
    this.signal?.throwIfAborted();
    return { code, stderr };
  }
}
