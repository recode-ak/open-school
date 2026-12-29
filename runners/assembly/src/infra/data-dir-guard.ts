import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { AppMode } from 'dmg-core/app';
import type { OpenPolisSource } from 'open-polis/connect';
import type { UsersSource } from 'open-users/connect';
import {
  DATA_FILES,
  OLD_TASKS_FILE,
  REQUIRED_FILES,
  STREAM_RECORDS_FILE,
  STUDENT_RECORDS_FILE,
  TASKS_MOVED_FILE,
  WORLD_FILE,
} from '../data-layout';
import { type AuditIssue, DataDirAudit } from './data-dir-audit';
import { OldUserRecord } from './old-user-record';

/** Чьи записи в обязательном файле — словом отказа. */
const WHOSE: Readonly<Record<string, string>> = {
  [DATA_FILES.user]: 'людей',
  [DATA_FILES.member]: 'участников',
};

const RESTORE =
  'Данные пропали — docs/guides/ops/backup.md, новая установка — README.md, «Установка»';

/** Порядок переезда людей в сервис: записи прежнего вида принимает он, а не школа. */
const USERS_MOVE_GUIDE = 'docs/guides/ops/users-move.md';

/** Порядок перехода потоков: прежние файлы новая версия не читает. */
const STREAMS_SWITCH_GUIDE =
  'docs/guides/ops/data.md, «Выкатка: потоки в polis»';

/** Порядок переноса задач: прежний файл новая версия не читает. */
const TASKS_MOVE_GUIDE = 'docs/guides/ops/tasks-move.md';

/**
 * Готов ли каталог данных `DB_DIR` к работе: вход, который пишет в данные или
 * пишет по ним людям, зовёт `ensureReady` до первого обращения к каталогу.
 * `open-users` на пропавший файл людей отвечает «никого нет»: бот завёл бы известных
 * заново с новыми uuid; без файла участников он молчал бы всем. Источник людей
 * (`people`) — тот же, что уходит в сборку: люди в сервисе — их файл не нужен. Что негодно,
 * решает `DataDirAudit`, здесь — его первая находка словами отказа; своё — тестовый
 * мир в production, незаконченный переезд людей, переход потоков и перенос задач. Только читает.
 */
export class DataDirGuard {
  private readonly audit: DataDirAudit;

  constructor(
    private readonly dbDir: string,
    private readonly mode: AppMode,
    private readonly people: UsersSource,
    /** Откуда полисы; называет вход, который работает с живым polis. */
    private readonly polis?: OpenPolisSource,
  ) {
    this.audit = new DataDirAudit(dbDir, people);
  }

  /** Данные не готовы — исключение с причиной и путём к файлу, без данных людей. */
  async ensureReady(): Promise<void> {
    const unmoved =
      (await this.unmovedProblem()) ??
      (await this.unswitchedProblem()) ??
      (await this.tasksProblem());
    if (unmoved !== undefined) {
      throw new Error(`Каталог данных не готов: ${unmoved}`);
    }
    const { issues } = await this.audit.run(REQUIRED_FILES);
    const [first] = issues;
    const problem =
      first === undefined ? this.worldProblem() : this.textOf(first, issues);
    if (problem !== undefined) {
      throw new Error(`Каталог данных не готов: ${problem}`);
    }
  }

  /**
   * Люди в сервисе, а прежний их файл на месте. По его имени решают, работала ли
   * новая версия и можно ли просто вернуть прежнюю, поэтому до переименования
   * она не стартует. Временно, до конца отката: долг — в `docs/roadmap/debt/code.md`.
   */
  private async unmovedProblem(): Promise<string | undefined> {
    if (!('url' in this.people)) return undefined;
    const audit = new DataDirAudit(this.dbDir, { people: [] });
    const { issues } = await audit.run(['user']);
    // Не читается — прежний ли он, не сказать; после переезда его тут нет вовсе.
    const old = issues.find(({ kind }) => kind === 'old');
    const lying = old ?? issues.find(({ kind }) => kind === 'unreadable');
    if (lying === undefined) return undefined;
    const path = resolve(this.dbDir, lying.file);
    const what =
      old === undefined
        ? `${path} не читается`
        : `в ${path} записей прежнего вида — ${old.count}`;
    return `переезд людей не закончен: задан USERS_URL, а ${what}. Порядок — ${USERS_MOVE_GUIDE}, «Где мы»`;
  }

  /**
   * Полисы в сервисе, прежние потоки на месте, а половин, что читает эта версия,
   * нет: бот показал бы школу без потоков. Нет и прежних — установка новая.
   * Временно, до конца отката — D-DEBT-64.
   */
  private async unswitchedProblem(): Promise<string | undefined> {
    if (this.polis === undefined || !('url' in this.polis)) return undefined;
    const halves = [STREAM_RECORDS_FILE, STUDENT_RECORDS_FILE];
    const missing = halves
      .map((it) => resolve(this.dbDir, it))
      .filter((it) => !existsSync(it));
    if (missing.length === 0) return undefined;
    const what = await this.lying(DATA_FILES.stream, 'потоков');
    if (what === undefined) return undefined;
    return `переход потоков не закончен: задан POLIS_URL, ${what}, а нет ${missing.join(' и ')}. Порядок — ${STREAMS_SWITCH_GUIDE}`;
  }

  /**
   * Прежние задачи лежат, а отметки о переносе нет: первая же сверка открыла бы
   * их в polis громко, и каждому снова пришла бы «Новая задача». Только в
   * production: сам перенос работает приложением в режиме разработки.
   * Временно, до конца отката — D-DEBT-73.
   */
  private async tasksProblem(): Promise<string | undefined> {
    if (this.mode !== 'production') return undefined;
    const moved = resolve(this.dbDir, TASKS_MOVED_FILE);
    if (existsSync(moved)) return undefined;
    const what = await this.lying(OLD_TASKS_FILE, 'задач');
    if (what === undefined) return undefined;
    return `перенос задач не закончен: ${what}, а нет ${moved}. Порядок — ${TASKS_MOVE_GUIDE}`;
  }

  /** Записи прежнего файла словами; файла нет или он пуст — `undefined`. */
  private async lying(
    file: string,
    whose: string,
  ): Promise<string | undefined> {
    const path = resolve(this.dbDir, file);
    if (!existsSync(path)) return undefined;
    const rows = await readFile(path, 'utf8')
      .then((text): unknown => JSON.parse(text))
      .catch(() => undefined);
    if (!Array.isArray(rows)) return `${path} не читается`;
    return rows.length > 0 ? `в ${path} ${whose} — ${rows.length}` : undefined;
  }

  private textOf(issue: AuditIssue, issues: readonly AuditIssue[]): string {
    const path = resolve(this.dbDir, issue.file);
    const whose = WHOSE[issue.file];
    switch (issue.kind) {
      case 'missing':
        return issue.file === DATA_FILES.member
          ? `нет файла ${whose} ${path}: в нём роли и личка бота, пустой список вместо него стёр бы их молча. ${RESTORE}`
          : this.noPeople(path);
      case 'empty':
        return `в файле ${whose} ${path} нет ни одной записи. ${RESTORE}`;
      case 'old':
        return `в файле ${whose} ${path} записей прежнего вида — ${issue.count}: их принимает сервис людей. Порядок — ${USERS_MOVE_GUIDE}`;
      case 'twins':
        return `в файле ${whose} ${path} запись ${issue.index}: ${issue.message}. open-users такой файл не читает`;
      case 'unreadable':
        return DataDirGuard.unread(
          `${whose} ${path}`,
          'это не JSON-список записей',
        );
      case 'invalid': {
        // Сообщения аудита цитируют значения записи — в отказ идёт только место.
        const broken = issues.filter(
          ({ kind, file }) => kind === 'invalid' && file === issue.file,
        ).length;
        return DataDirGuard.unread(
          `${whose} ${path}`,
          `записей с ошибкой — ${broken}, первая — индекс ${issue.index} (${issue.uuid ?? 'без uuid'})`,
        );
      }
    }
  }

  /** Файла людей нет: опечатка, потеря — или переезд, и тогда снимок вернул бы прежних людей. */
  private noPeople(path: string): string {
    const moved = resolve(this.dbDir, OldUserRecord.MOVED_FILE);
    return existsSync(moved)
      ? `нет файла людей ${path}, а рядом — ${moved}: люди уже в сервисе, задай USERS_URL; снимок не восстанавливать. Порядок — ${USERS_MOVE_GUIDE}, «Где мы»`
      : `нет файла людей ${path}. Проверь DB_DIR; люди в сервисе — задай USERS_URL. ${RESTORE}`;
  }

  private static unread(which: string, why: string): string {
    return `файл ${which} не читается: ${why}. Подробности — bun run data:audit с тем же DB_DIR`;
  }

  /** Тестовый мир в production: люди ненастоящие, а писал бы бот настоящим. */
  private worldProblem(): string | undefined {
    if (this.mode !== 'production') return undefined;
    const path = resolve(this.dbDir, WORLD_FILE);
    return existsSync(path)
      ? `в каталоге тестовый мир (${path}), в production он не запускается. Проверь DB_DIR`
      : undefined;
  }
}
