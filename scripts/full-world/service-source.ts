import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { SourceSpec } from './full-world.types';

const VERSION = /^v?(\d+\.\d+\.\d+(?:-[\w.]+)?)$/;

/** Код `git ls-remote --exit-code`, когда такого тега нет. */
const NO_TAG = 2;

/** Что можно знать git и bun: ни токенов, ни адресов из `.env`. */
const KNOWN = ['HOME', 'PATH', 'USER', 'LANG', 'SSH_AUTH_SOCK'] as const;

/**
 * Исходник сервиса на версии, что стоит в каталоге Bun, или на названной.
 * В пакете из `node_modules` точек входа нет, на теге — тоже: тег несёт состав
 * пакета, исходник версии — его второй родитель.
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
    const [address = '', tag = ''] = entry.replace(/^git\+/, '').split('#');
    if (!VERSION.test(tag)) throw new Error(`Мир: у ${name} в каталоге не тег`);
    const wanted = VERSION.exec(version ?? tag)?.[1];
    if (wanted === undefined) {
      throw new Error(`Мир: «${version}» — не версия ${name}, ждём 1.2.3`);
    }
    return { name, address, tag: `v${wanted}` };
  }

  /** Каталог исходника с зависимостями; готовый берётся из кеша. */
  async dir({ name, address, tag }: SourceSpec): Promise<string> {
    const ready = join(this.cache, `${name}-${tag}`);
    if (existsSync(ready)) return ready;
    this.say(`${name} ${tag}: беру исходник`);
    // Кеш появляется целиком; рядом может качать другой прогон — имя своё
    const part = `${ready}.part-${process.pid}`;
    mkdirSync(this.cache, { recursive: true });
    try {
      await this.mustHave({ name, address, tag });
      const clone = ['git', 'clone', '--quiet', '--depth', '2'];
      await this.run([...clone, '--branch', tag, address, part], this.cache);
      await this.run(['git', 'checkout', '--quiet', `${tag}^2`], part);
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

  /** Версии нет — отказ своими словами, а не выводом git. */
  private async mustHave({ name, address, tag }: SourceSpec): Promise<void> {
    const ask = ['git', 'ls-remote', '--exit-code', '--tags', address];
    const { code, stderr } = await this.spawn([...ask, tag], this.cache);
    if (code === NO_TAG) {
      throw new Error(`Мир: у ${name} нет версии ${tag.slice(1)}`);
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
