import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { UsersMoveIssue } from './users-move.types';

/**
 * Каталоги, где uuid человека — не ссылка школы на него: сами люди и участники,
 * снимки, журналы (автор давних операций) и фикстуры.
 */
const ASIDE: ReadonlySet<string> = new Set([
  'users',
  'members',
  'backup',
  'backup-adhoc',
  'oplog',
  'replay',
  'fixtures',
]);

/**
 * Ссылки на людей в записях школы: вхождения uuid текстом во всех файлах каталога
 * данных. Какие файлы ссылаются, заранее не перечислено: незнакомый файл тоже
 * считается. Файл, который не прочесть, — помеха: в нём может быть ссылка.
 */
export class UsersMoveRefs {
  /** uuid → файл → сколько раз. */
  private readonly found: ReadonlyMap<string, Map<string, number>>;
  private readonly unread: UsersMoveIssue[] = [];

  private constructor(
    private readonly dbDir: string,
    uuids: readonly string[],
  ) {
    this.found = new Map(uuids.map((uuid) => [uuid.toLowerCase(), new Map()]));
  }

  /** Искать некого — каталог не читается. */
  static async find(
    dbDir: string,
    uuids: readonly string[],
  ): Promise<UsersMoveRefs> {
    const refs = new UsersMoveRefs(dbDir, uuids);
    if (uuids.length > 0) await refs.scan('');
    return refs;
  }

  /** Файлы, которых не прочесть; пусто — ссылки сосчитаны все. */
  get issues(): readonly UsersMoveIssue[] {
    return this.unread;
  }

  /** Файлы, где человек назван, и сколько раз. */
  in(uuid: string): readonly (readonly [file: string, times: number])[] {
    return [...(this.found.get(uuid.toLowerCase()) ?? [])];
  }

  count(uuid: string): number {
    return this.in(uuid).reduce((sum, [, times]) => sum + times, 0);
  }

  private async scan(dir: string): Promise<void> {
    const entries = await this.attempt(dir, (path) =>
      readdir(path, { withFileTypes: true }),
    );
    if (entries === undefined) return;
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      if (dir === '' && ASIDE.has(entry.name)) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await this.scan(path);
      else await this.search(path);
    }
  }

  private async search(file: string): Promise<void> {
    const text = await this.attempt(file, (path) => readFile(path, 'utf8'));
    if (text === undefined) return;
    const uuids = new RegExp([...this.found.keys()].join('|'), 'gi');
    for (const [match] of text.matchAll(uuids)) {
      const files = this.found.get(match.toLowerCase());
      files?.set(file, (files.get(file) ?? 0) + 1);
    }
  }

  private async attempt<T>(
    path: string,
    read: (path: string) => Promise<T>,
  ): Promise<T | undefined> {
    try {
      return await read(join(this.dbDir, path));
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      this.unread.push({
        at: path,
        problem: `не прочесть при поиске ссылок: ${code}`,
      });
      return undefined;
    }
  }
}
