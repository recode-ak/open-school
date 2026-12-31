import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { join, sep } from 'node:path';
import { DATA_FILES, USERS_COPY_FILE } from '@o-scl/assembly';

/**
 * Рабочие каталоги этой машины: сервера и репозитория. `data` — отдельно: она
 * может лежать в другом месте, а здесь быть ссылкой.
 */
export const LIVE_DIRS: readonly string[] = [
  ...['/srv/open-school', '/srv/open-school/data'],
  join(import.meta.dir, '../../data'),
];

type Known = { readonly user: { uuid: string; telegramId?: number } };
type Member = { readonly uuid: string; readonly directChannel?: string };

/** Каталог одного прогона: журналы и вызовы, читает их только хозяин. */
class RunDir {
  constructor(readonly path: string) {
    mkdirSync(path, { recursive: true, mode: 0o700 });
  }

  /** Каталог внутри, готовый. */
  dir(name: string): string {
    const path = join(this.path, name);
    mkdirSync(path, { recursive: true });
    return path;
  }

  append(name: string, text: string): void {
    appendFileSync(join(this.path, name), text, { mode: 0o600 });
  }
}

/** Копия данных школы: точно ли это копия, и кто в ней проверит бота. */
export class CopyDir {
  /** `live` — каталоги, которых репетиция не касается. */
  constructor(
    private readonly path: string,
    private readonly live: readonly string[],
  ) {}

  /** Почему с этим каталогом бота запускать нельзя; можно — `undefined`. */
  refusal(): string | undefined {
    const { path } = this;
    if (!existsSync(path)) return `каталога нет: ${path}`;
    const real = realpathSync(path);
    const near = this.live.find((it) => CopyDir.overlap(real, it));
    if (near !== undefined) return `${path} — рабочий каталог (${near})`;
    if (!existsSync(join(real, DATA_FILES.member))) {
      return `это не данные школы, нет ${DATA_FILES.member}: ${path}`;
    }
    const links = CopyDir.linksIn(real);
    if (links === 0) return undefined;
    return `в копии ссылок — ${links}: запись ушла бы в чужой файл. Копируй без них, cp -rL`;
  }

  /** Telegram человека, которого бот обязан узнать: он в копии людей, личка открыта. */
  async witness(): Promise<number | undefined> {
    const members = await this.rows<Member>(DATA_FILES.member);
    const open = new Set(
      members
        .filter(({ directChannel }) => directChannel === 'open')
        .map(({ uuid }) => uuid),
    );
    const known = await this.known();
    return known.find(({ user }) => user.telegramId && open.has(user.uuid))
      ?.user.telegramId;
  }

  /** Telegram, которого в копии людей нет. */
  async stranger(): Promise<number> {
    const known = await this.known();
    return Math.max(0, ...known.map(({ user }) => user.telegramId ?? 0)) + 1;
  }

  run(at: number): RunDir {
    const [day = '', time = ''] = new Date(at).toISOString().split(/[T.]/);
    const name = `${day.replaceAll('-', '')}-${time.replaceAll(':', '')}`;
    return new RunDir(join(this.path, 'rehearsal', name));
  }

  private known(): Promise<readonly Known[]> {
    return this.rows<Known>(USERS_COPY_FILE);
  }

  private async rows<T>(name: string): Promise<readonly T[]> {
    const file = Bun.file(join(this.path, name));
    return (await file.exists()) ? file.json() : [];
  }

  /** Тот же каталог, внутри или вокруг — по настоящим путям и по диску. */
  private static overlap(real: string, live: string): boolean {
    if (!existsSync(live)) return false;
    const other = realpathSync(live);
    const [a, b] = [statSync(real), statSync(other)];
    if (a.dev === b.dev && a.ino === b.ino) return true;
    const isIn = (inner: string, outer: string) =>
      `${inner}${sep}`.startsWith(`${outer}${sep}`);
    return isIn(real, other) || isIn(other, real);
  }

  /** Мягкие и жёсткие. */
  private static linksIn(dir: string): number {
    const found = readdirSync(dir, { recursive: true, withFileTypes: true });
    return found.filter(
      (it) =>
        it.isSymbolicLink() ||
        (it.isFile() && statSync(join(it.parentPath, it.name)).nlink > 1),
    ).length;
  }
}
