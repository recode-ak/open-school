import { link, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  DATA_FILES,
  SchoolPeople,
  USERS_COPY_FILE,
  usersSource,
} from '@o-scl/assembly';
import { UsersMoveCopyLog } from './copy-log';
import { UsersMoveFile } from './file';
import { UsersMoveSource } from './source';
import type {
  UsersMoveCommand,
  UsersMoveIssue,
  UsersMovePreview,
} from './users-move.types';

/** Куда пишет подключение, пока копия не проверена. */
const DRAFT_FILE = `${USERS_COPY_FILE}.draft`;

type CopyPreview = UsersMovePreview & {
  /** Сколько участников; нет — файл участников негоден. */
  readonly members?: number;
  /** Скольких из них знает сервис; нет — его не спросили или он не ответил. */
  readonly known?: number;
};

/**
 * Копия людей бота, наполненная до запуска: каждая строка — из ответа сервиса в
 * этом запуске. Поэтому пишется она в черновик, которого раньше не было: с
 * лежащей копией подключение при сбое ответило бы из неё, и старое сошло бы за
 * новое. Копией черновик становится, когда в нём все участники.
 */
export class UsersMoveCopy implements UsersMoveCommand<CopyPreview> {
  readonly target = USERS_COPY_FILE;
  readonly noun = 'людей копии';

  private readonly source: UsersMoveSource;

  private constructor(
    private readonly dbDir: string,
    private readonly url: string,
  ) {
    this.source = new UsersMoveSource(dbDir);
  }

  /** Адреса нет или он негоден — исключение: из файла каталога людей не берём. */
  static at(dbDir: string, url: string | undefined): UsersMoveCopy {
    if (!url) throw new Error('Не задан USERS_URL — адрес сервиса людей');
    usersSource(dbDir, url);
    return new UsersMoveCopy(dbDir, url);
  }

  async preview(): Promise<CopyPreview> {
    const [members, copy] = await Promise.all([
      this.source.members(),
      UsersMoveFile.read(this.dbDir, USERS_COPY_FILE),
    ]);
    const issues = [...members.issues, ...members.refused()];
    const lies = !copy.missing;
    if (lies) {
      issues.push({
        at: USERS_COPY_FILE,
        problem: 'уже лежит: отложи её и повтори',
      });
    }
    const seen = { sources: [members.file], issues, lies };
    if (issues.length > (lies ? 1 : 0)) return seen;
    const rows = members.rows.map(({ uuid }) => ({ uuid }));
    const asked = { ...seen, members: rows.length, rows };
    try {
      const { users } = await this.people().byIds(rows.map(({ uuid }) => uuid));
      const known = new Set(users.map(({ uuid }) => uuid));
      issues.push(...UsersMoveCopy.unknown(rows, known));
      return { ...asked, known: known.size };
    } catch (error) {
      issues.push({ at: 'сервис людей', problem: (error as Error).message });
      return asked;
    }
  }

  report({ members, known }: CopyPreview): string[] {
    return [
      ...(members === undefined ? [] : [`Участников: ${members}`]),
      ...(known === undefined ? [] : [`Сервис людей знает из них: ${known}`]),
    ];
  }

  async write({ sources, rows = [] }: CopyPreview) {
    const [changed] = await UsersMoveFile.changed(this.dbDir, sources);
    if (changed !== undefined) return changed;
    const draft = resolve(this.dbDir, DRAFT_FILE);
    await rm(draft, { force: true });
    try {
      const log = new UsersMoveCopyLog();
      await this.people(draft, log).byIds(rows.map(({ uuid }) => uuid));
      if (log.unsaved !== undefined) {
        throw new Error(`${DRAFT_FILE} — не записан: ${log.unsaved}`);
      }
      const issues = await this.differing(DRAFT_FILE, rows);
      if (issues.length > 0) {
        throw new Error(
          issues.map(({ at, problem }) => `${at} — ${problem}`).join('; '),
        );
      }
      // Не `rename`: он затёр бы копию бота, который успел подняться.
      await link(draft, resolve(this.dbDir, USERS_COPY_FILE));
      return undefined;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      return USERS_COPY_FILE;
    } finally {
      await rm(draft, { force: true });
    }
  }

  async verify({ sources, rows = [] }: CopyPreview) {
    const issues = await this.differing(USERS_COPY_FILE, rows);
    try {
      // Собрать подключение — та же проверка копии, что при старте бота.
      this.people(resolve(this.dbDir, USERS_COPY_FILE));
    } catch (error) {
      issues.push({
        at: USERS_COPY_FILE,
        problem: `не прочтёт бот: ${(error as Error).message}`,
      });
    }
    const changed = await UsersMoveFile.changed(this.dbDir, sources);
    return [
      ...issues,
      ...changed.map((at) => ({ at, problem: 'изменился во время записи' })),
    ];
  }

  /** Люди сервиса; `copy` — файл, в который подключение пишет ответы. */
  private people(copy?: string, log = new UsersMoveCopyLog()): SchoolPeople {
    return new SchoolPeople(
      usersSource(this.dbDir, this.url, copy),
      'production',
      log,
    );
  }

  /** Те ли люди в файле: ровно участники, каждый один раз. */
  private async differing(
    file: string,
    wanted: readonly { readonly uuid: string }[],
  ): Promise<UsersMoveIssue[]> {
    const { rows, issues } = await this.source.copy(file);
    const members = new Set(wanted.map(({ uuid }) => uuid));
    const found = new Set(rows.map(({ uuid }) => uuid));
    const place = (uuid: string) => `${file}: ${uuid}`;
    return [
      ...issues,
      ...[...members.difference(found)].map((uuid) => ({
        at: place(uuid),
        problem: 'записи нет',
      })),
      ...[...found.difference(members)].map((uuid) => ({
        at: place(uuid),
        problem: 'лишняя запись',
      })),
    ];
  }

  private static unknown(
    members: readonly { readonly uuid: string }[],
    known: ReadonlySet<string>,
  ): UsersMoveIssue[] {
    return members
      .filter(({ uuid }) => !known.has(uuid))
      .map(({ uuid }) => ({
        at: `${DATA_FILES.member}: ${uuid}`,
        problem: 'сервис людей такого не знает',
      }));
  }
}
