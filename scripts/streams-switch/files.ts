import { randomUUID } from 'node:crypto';
import {
  link,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import {
  DATA_FILES,
  STREAM_RECORDS_FILE,
  STUDENT_RECORDS_FILE,
} from '@o-scl/assembly';
import type { HalfFiles } from '@o-scl/be-stream';
import type { FilePair, SwitchStage } from './streams-switch.types';

const DRAFT = /\.json\.[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.draft$/;
const ASIDE = /\.(\d{4}-\d{2}-\d{2}T[\d-]+Z)\.json$/;

/**
 * Файлы потоков каталога: прежние (`old`) и половины (`halves`). Лежащее не
 * затирает: половины кладёт `link`, а заменённое и отложенное остаётся рядом с
 * меткой времени в имени.
 */
export class SwitchFiles {
  readonly old: HalfFiles;
  readonly halves: HalfFiles;

  constructor(dbDir: string) {
    const root = resolve(dbDir);
    this.old = {
      streamFile: join(root, DATA_FILES.stream),
      studentFile: join(root, DATA_FILES.student),
    };
    this.halves = {
      streamFile: join(root, STREAM_RECORDS_FILE),
      studentFile: join(root, STUDENT_RECORDS_FILE),
    };
  }

  static text(rows: readonly unknown[]): string {
    return JSON.stringify(rows, undefined, 2);
  }

  static async read({ streamFile, studentFile }: HalfFiles): Promise<FilePair> {
    return [
      await SwitchFiles.textOf(streamFile),
      await SwitchFiles.textOf(studentFile),
    ];
  }

  async stage(): Promise<SwitchStage> {
    const found = await SwitchFiles.read(this.halves);
    const lying = found.filter((it) => it !== undefined).length;
    if (lying === 2) return { kind: 'new' };
    if (lying === 0) return { kind: 'old' };
    const { streamFile, studentFile } = this.halves;
    const gone = found[0] === undefined ? streamFile : studentFile;
    const kept = found[0] === undefined ? studentFile : streamFile;
    const others = new Set(await this.stamps(kept));
    const stamp = (await this.stamps(gone)).find((it) => !others.has(it));
    if (stamp === undefined) return { kind: 'forward_unfinished' };
    return { kind: 'back_unfinished', stamp };
  }

  /** Есть ли половины, отложенные откатом. */
  async isSetAside(): Promise<boolean> {
    const { streamFile, studentFile } = this.halves;
    const both = [streamFile, studentFile].map((it) => this.stamps(it));
    return (await Promise.all(both)).flat().length > 0;
  }

  /** Собранное — во временном каталоге системы, пока `use` его читает. */
  async drafted<T>(
    [streams, students]: readonly [string, string],
    use: (files: HalfFiles) => Promise<T>,
  ): Promise<T> {
    const dir = await mkdtemp(join(tmpdir(), 'streams-switch-'));
    try {
      const files = {
        streamFile: join(dir, 'streams.json'),
        studentFile: join(dir, 'students.json'),
      };
      await writeFile(files.streamFile, streams);
      await writeFile(files.studentFile, students);
      return await use(files);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  /** Половины — оба черновика, затем оба файла; лежащий остаётся как есть. */
  async publish(files: readonly [string, string]): Promise<void> {
    const { streamFile, studentFile } = this.halves;
    const [lying, drafts] = [await SwitchFiles.read(this.halves), files];
    const paths = [streamFile, studentFile];
    await this.withDrafts(paths, drafts, async (from) => {
      for (const [i, path] of paths.entries()) {
        const draft = from[i];
        if (lying[i] === undefined && draft) await link(draft, path);
      }
    });
  }

  /** Прежние файлы — новым содержимым, что в них было — рядом. */
  async replace(files: readonly [string, string], stamp: string) {
    const paths = [this.old.streamFile, this.old.studentFile];
    await this.withDrafts(paths, files, async (from) => {
      for (const path of paths) {
        if ((await SwitchFiles.textOf(path)) === undefined) continue;
        await link(path, SwitchFiles.aside(path, stamp));
      }
      for (const [i, path] of paths.entries()) {
        const draft = from[i];
        if (draft) await rename(draft, path);
      }
    });
  }

  /** Половины больше не действуют: новая версия с ними не поднимется. */
  async setHalvesAside(stamp: string): Promise<void> {
    for (const path of [this.halves.streamFile, this.halves.studentFile]) {
      if ((await SwitchFiles.textOf(path)) === undefined) continue;
      // Одним действием: между копией и удалением оборванный откат не узнать.
      await rename(path, SwitchFiles.aside(path, stamp));
    }
  }

  private async withDrafts(
    paths: readonly string[],
    texts: readonly [string, string],
    use: (drafts: readonly string[]) => Promise<void>,
  ): Promise<void> {
    const drafts = paths.map((it) => `${it}.${randomUUID()}.draft`);
    for (const path of paths) await SwitchFiles.removeDrafts(path);
    try {
      for (const [i, draft] of drafts.entries()) {
        await writeFile(draft, texts[i] ?? '', { flag: 'wx' });
      }
      await use(drafts);
    } finally {
      for (const draft of drafts) await rm(draft, { force: true });
    }
  }

  /** Черновики, которые оставил убитый запуск. */
  private static async removeDrafts(path: string): Promise<void> {
    const names = await readdir(dirname(path)).catch(() => []);
    for (const name of names) {
      const isOwn = name.startsWith(basename(path)) && DRAFT.test(name);
      if (isOwn) await rm(join(dirname(path), name));
    }
  }

  /** Метки отложенных копий файла. */
  private async stamps(path: string): Promise<readonly string[]> {
    const start = `${basename(path, '.json')}.`;
    const names = await readdir(dirname(path)).catch(() => []);
    return names
      .filter((it) => it.startsWith(start))
      .flatMap((it) => ASIDE.exec(it)?.[1] ?? []);
  }

  private static aside(path: string, stamp: string): string {
    return path.replace(/\.json$/, `.${stamp}.json`);
  }

  private static async textOf(path: string): Promise<string | undefined> {
    try {
      return await readFile(path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }
}
